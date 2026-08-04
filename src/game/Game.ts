import { Application, Container } from 'pixi.js';
import type { SimState } from '../core/types';
import { COMMAND_LABEL } from '../core/types';
import type { CommandType } from '../core/types';
import { screenToGrid, TILE_H, TILE_W } from '../core/iso';
import { IsoGrid } from '../world/IsoGrid';
import { Robot } from '../robots/Robot';
import {
  compileRobotScript,
  DEFAULT_SCRIPT,
} from '../python/runtime';
import { loadUnitAtlas, preloadUnitAtlases, type UnitKind } from '../robots/sprites';
import { UNIT_SHOP, unitShopItem, unitPrice } from '../robots/shop';
import { FarmField } from '../farming/FarmField';
import {
  SEEDS,
  unlockedSeeds,
  expandFieldCost,
  MAX_FIELD_SIZE,
} from '../farming/seeds';

interface SpawnSpec {
  id: string;
  name: string;
  kind: UnitKind;
  x: number;
  y: number;
  facing: 0 | 1 | 2 | 3;
  color: number;
}

interface LevelConfig {
  id: string;
  name: string;
  width: number;
  height: number;
  blocked: Array<[number, number]>;
  startingBolts: number;
  startingSeeds: Record<string, number>;
  defaultScript: string;
}

const FARM_LEVEL: LevelConfig = {
  id: 'farm',
  name: 'Campo',
  width: 6,
  height: 6,
  blocked: [
    [2, 2],
    [3, 4],
  ],
  // Soldi per un rover (70) + semi; nessun macchinario iniziale
  startingBolts: 120,
  startingSeeds: {},
  defaultScript: DEFAULT_SCRIPT,
};

const UNIT_COLORS: Record<UnitKind, number> = {
  drone: 0x3dd6c6,
  rover: 0x6b9fff,
};

export class Game {
  readonly app: Application;
  readonly world = new Container();
  readonly entities = new Container();
  readonly levelId: string;
  readonly levelName: string;

  grid: IsoGrid;
  farm: FarmField;
  robots: Robot[] = [];
  selected: Robot | null = null;

  state: SimState = 'idle';
  bolts = 0;
  inventory: Record<string, number> = {};
  selectedSeed = 'grano';
  expandCount = 0;
  lastActionMsg: string | null = null;
  actionSeq = 0;
  pythonStatus: 'loading' | 'ready' | 'error' = 'loading';
  lastCompileError: string | null = null;
  compiling = false;

  private spawnSnapshots: SpawnSpec[] = [];
  private unitSeq = 0;
  private listeners: Array<() => void> = [];
  private levelConfig: LevelConfig;
  private onResize: (() => void) | null = null;

  constructor(app: Application, _levelId: string = 'farm') {
    this.app = app;
    this.levelConfig = FARM_LEVEL;
    this.levelId = this.levelConfig.id;
    this.levelName = this.levelConfig.name;
    this.entities.sortableChildren = true;

    const { width, height, blocked, startingBolts, startingSeeds } = this.levelConfig;
    this.farm = new FarmField(width, height, blocked);
    this.grid = new IsoGrid(width, height, blocked);
    this.grid.attachFarm(this.farm);

    this.bolts = startingBolts;
    this.inventory = { ...startingSeeds };
    this.selectedSeed = 'grano';
  }

  destroy(): void {
    if (this.onResize) {
      window.removeEventListener('resize', this.onResize);
      this.onResize = null;
    }
    const ro = (this as { _ro?: ResizeObserver })._ro;
    if (ro) {
      ro.disconnect();
      (this as { _ro?: ResizeObserver })._ro = undefined;
    }
    this.app.stage.removeChildren();
    this.robots.forEach((r) => r.view.destroy({ children: true }));
    this.robots = [];
    this.selected = null;
    this.state = 'idle';
    this.listeners = [];
  }

  subscribe(listener: () => void): void {
    this.listeners.push(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  async init(): Promise<void> {
    this.app.stage.addChild(this.world);
    this.world.addChild(this.grid.view);
    this.world.addChild(this.farm.view);
    this.world.addChild(this.entities);

    await preloadUnitAtlases();
    this.spawnSnapshots = [];
    this.fitCamera();
    this.bindInput();

    this.app.ticker.add((ticker) => this.update(ticker.deltaMS / 1000));
    this.notify();
  }

  setPythonStatus(status: 'loading' | 'ready' | 'error'): void {
    this.pythonStatus = status;
    this.notify();
  }

  private findFreeCell(): { x: number; y: number } | null {
    for (let y = 0; y < this.farm.height; y++) {
      for (let x = 0; x < this.farm.width; x++) {
        if (!this.farm.isWalkable(x, y)) continue;
        const occupied = this.robots.some((r) => r.gridX === x && r.gridY === y);
        if (!occupied) return { x, y };
      }
    }
    return null;
  }

  private async createRobot(spec: SpawnSpec): Promise<Robot> {
    const atlas = await loadUnitAtlas(spec.kind);
    const robot = new Robot(
      spec.id,
      spec.name,
      spec.kind,
      atlas,
      spec.x,
      spec.y,
      spec.facing,
      spec.color,
    );
    robot.script = this.levelConfig.defaultScript;
    this.robots.push(robot);
    this.spawnSnapshots.push({ ...spec });
    this.entities.addChild(robot.view);
    return robot;
  }

  async buyUnit(kind: UnitKind): Promise<boolean> {
    const item = unitShopItem(kind);
    if (!item) return false;
    const owned = this.robots.filter((r) => r.kind === kind).length;
    const cost = unitPrice(kind, owned);
    if (this.bolts < cost) {
      this.pushAction(`Punti insufficienti (servono ${cost})`);
      return false;
    }
    const cell = this.findFreeCell();
    if (!cell) {
      this.pushAction('Nessuna cella libera sul campo');
      return false;
    }
    this.bolts -= cost;
    this.unitSeq += 1;
    const label = kind === 'drone' ? 'Drone' : 'Rover';
    const spec: SpawnSpec = {
      id: `${kind}-${this.unitSeq}`,
      name: `${label}-${String(this.unitSeq).padStart(2, '0')}`,
      kind,
      x: cell.x,
      y: cell.y,
      facing: 1,
      color: UNIT_COLORS[kind],
    };
    const robot = await this.createRobot(spec);
    this.selectRobot(robot);
    this.pushAction(`${item.name} acquistato (−${cost} pt)`);
    return true;
  }

  unitCost(kind: UnitKind): number {
    const owned = this.robots.filter((r) => r.kind === kind).length;
    return unitPrice(kind, owned);
  }

  unitShop() {
    return UNIT_SHOP.map((u) => ({
      ...u,
      cost: this.unitCost(u.kind),
      owned: this.robots.filter((r) => r.kind === u.kind).length,
    }));
  }

  /** Messaggio toast senza forzare rebuild UI pesanti */
  pushAction(msg: string): void {
    this.lastActionMsg = msg;
    this.actionSeq += 1;
    this.notify();
  }

  /** Adatta scala e posizione della mappa a qualsiasi dimensione finestra */
  fitCamera(): void {
    const apply = () => {
      const { width, height } = this.app.screen;
      if (width <= 0 || height <= 0) return;

      const gw = this.grid.width;
      const gh = this.grid.height;
      const mapW = ((gw + gh) * TILE_W) / 2 + TILE_W;
      const mapH = ((gw + gh) * TILE_H) / 2 + TILE_H;

      const padX = Math.max(16, width * 0.05);
      const padY = Math.max(16, height * 0.06);
      const scale = Math.min(
        (width - padX * 2) / mapW,
        (height - padY * 2) / mapH,
        2.4,
      );

      this.world.scale.set(Math.max(0.35, scale));
      this.world.x = width / 2;
      this.world.y = height * 0.4;
    };

    apply();
    requestAnimationFrame(apply);

    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.onResize = apply;
    window.addEventListener('resize', this.onResize);

    const area = document.getElementById('game-area');
    if (area && 'ResizeObserver' in window) {
      const ro = new ResizeObserver(() => apply());
      ro.observe(area);
      (this as { _ro?: ResizeObserver })._ro = ro;
    }
  }

  private bindInput(): void {
    this.app.canvas.addEventListener('pointerdown', (e) => {
      const bounds = this.app.canvas.getBoundingClientRect();
      const sx = e.clientX - bounds.left;
      const sy = e.clientY - bounds.top;

      const scale = this.world.scale.x || 1;
      const wx = (sx - this.world.x) / scale;
      const wy = (sy - this.world.y) / scale;

      let hit: Robot | null = null;
      for (const robot of [...this.robots].reverse()) {
        const lx = wx - robot.view.x;
        const ly = wy - robot.view.y;
        if (robot.containsPoint(lx, ly)) {
          hit = robot;
          break;
        }
      }

      if (hit) {
        this.selectRobot(hit);
        return;
      }

      const grid = screenToGrid(wx, wy);
      if (!this.grid.inBounds(grid.x, grid.y)) {
        this.selectRobot(null);
      }
    });
  }

  selectRobot(robot: Robot | null): void {
    for (const r of this.robots) r.setSelected(r === robot);
    this.selected = robot;
    this.lastCompileError = null;
    this.notify();
  }

  /** Posizione del robot in coordinate locali a #game-area / canvas */
  getRobotCanvasPos(robot: Robot): { x: number; y: number } {
    const scale = this.world.scale.x || 1;
    return {
      x: this.world.x + robot.view.x * scale,
      y: this.world.y + robot.view.y * scale,
    };
  }

  saveSelectedScript(source: string): void {
    if (!this.selected) return;
    this.selected.script = source;
  }

  async compileSelected(source: string): Promise<boolean> {
    if (!this.selected || this.compiling) return false;
    this.compiling = true;
    this.lastCompileError = null;
    this.selected.script = source;
    this.notify();

    const result = await compileRobotScript(source, this.selected.maxCommands);
    this.compiling = false;

    if (!result.ok) {
      this.lastCompileError = result.error;
      this.notify();
      return false;
    }

    this.selected.setCommands(result.commands);
    this.lastCompileError = null;
    this.notify();
    return true;
  }

  clearCommands(): void {
    this.selected?.clearCommands();
    this.notify();
  }

  play(): void {
    this.state = 'running';
    this.notify();
  }

  pause(): void {
    if (this.state === 'running') {
      this.state = 'paused';
      this.notify();
    }
  }

  /** Solo riporta le macchine allo spawn: non tocca soldi, semi, campo. */
  reset(): void {
    this.state = 'idle';
    for (let i = 0; i < this.robots.length; i++) {
      const snap = this.spawnSnapshots[i];
      if (!snap) continue;
      this.robots[i].resetTo(snap.x, snap.y, snap.facing);
      this.robots[i].commandIndex = 0;
    }
    this.pushAction('Macchine riportate allo spawn');
  }

  setSelectedSeed(seedId: string): void {
    if (!SEEDS[seedId]) return;
    this.selectedSeed = seedId;
    this.notify();
  }

  fieldExpandCost(): number {
    return expandFieldCost(this.expandCount);
  }

  canExpandField(): boolean {
    return this.farm.width < MAX_FIELD_SIZE && this.farm.height < MAX_FIELD_SIZE;
  }

  expandField(): boolean {
    if (!this.canExpandField()) {
      this.pushAction(`Campo al massimo (${MAX_FIELD_SIZE}×${MAX_FIELD_SIZE})`);
      return false;
    }
    const cost = this.fieldExpandCost();
    if (this.bolts < cost) {
      this.pushAction(`Punti insufficienti (servono ${cost})`);
      return false;
    }
    const ok = this.grid.expand(MAX_FIELD_SIZE);
    if (!ok) {
      this.pushAction('Impossibile allargare il campo');
      return false;
    }
    this.bolts -= cost;
    this.expandCount += 1;
    this.fitCamera();
    this.pushAction(`Campo ${this.farm.width}×${this.farm.height} (−${cost} pt)`);
    return true;
  }

  buySeed(seedId: string, qty = 1): boolean {
    const seed = SEEDS[seedId];
    if (!seed) return false;
    const cost = seed.buyCost * qty;
    if (this.bolts < cost) {
      this.pushAction(`Punti insufficienti (servono ${cost})`);
      return false;
    }
    this.bolts -= cost;
    this.inventory[seedId] = (this.inventory[seedId] ?? 0) + qty;
    this.pushAction(`+${qty} ${seed.name} (−${cost} pt)`);
    return true;
  }

  seedCount(seedId: string): number {
    return this.inventory[seedId] ?? 0;
  }

  availableSeeds() {
    return unlockedSeeds();
  }

  tryPlant(robot: Robot): void {
    const seed = SEEDS[this.selectedSeed];
    if (!seed) return;
    const count = this.seedCount(seed.id);
    if (count <= 0) return;
    const result = this.farm.plant(robot.gridX, robot.gridY, seed);
    if (!result.ok) return;
    this.inventory[seed.id] = count - 1;
    this.grid.refresh();
    this.pushAction(`Piantato ${seed.name}`);
  }

  tryHarvest(robot: Robot): void {
    const result = this.farm.harvest(robot.gridX, robot.gridY);
    if (!result.ok) return;
    const value = result.value ?? 0;
    this.bolts += value;
    const name = SEEDS[result.seedId!]?.name ?? result.seedId;
    this.grid.refresh();
    this.pushAction(`+${value} pt · ${name}`);
  }

  private update(dt: number): void {
    const simRunning = this.state === 'running';
    for (const robot of this.robots) {
      robot.tickVisual(dt, simRunning);
    }

    if (!simRunning) return;
    const step = dt;

    if (this.farm.tick(step)) {
      this.grid.refresh();
    }

    const walkable = (x: number, y: number, self: Robot) => {
      if (!this.grid.isWalkable(x, y)) return false;
      return !this.robots.some(
        (r) =>
          r !== self &&
          r.phase !== 'moving' &&
          r.gridX === x &&
          r.gridY === y,
      );
    };

    const actions = {
      onPlant: (r: Robot) => this.tryPlant(r),
      onHarvest: (r: Robot) => this.tryHarvest(r),
    };

    for (const robot of this.robots) {
      robot.update(step, (x, y) => walkable(x, y, robot), actions);
    }
  }
}

export function commandLabel(type: CommandType): string {
  return COMMAND_LABEL[type];
}
