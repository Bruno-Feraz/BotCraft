import { Container, Graphics } from 'pixi.js';
import { gridToScreen, depthKey } from '../core/iso';
import { SEEDS, soilColor } from './seeds';
import type {
  CropStage,
  HarvestResult,
  PlantResult,
  PlotState,
  SeedDef,
} from './types';

const DIRS: Array<[number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export class FarmField {
  width: number;
  height: number;
  readonly view = new Container();
  private plots: PlotState[][];
  private blocked: boolean[][];
  private cropsLayer = new Container();

  constructor(
    width: number,
    height: number,
    blockedCells: Array<[number, number]> = [],
  ) {
    this.width = width;
    this.height = height;
    this.blocked = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => false),
    );
    for (const [x, y] of blockedCells) {
      if (this.inBounds(x, y)) this.blocked[y][x] = true;
    }
    this.plots = Array.from({ length: height }, () =>
      Array.from({ length: width }, (): PlotState => ({
        seedId: null,
        stage: 'empty',
        growthT: 0,
      })),
    );
    this.view.addChild(this.cropsLayer);
    this.redraw();
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  isBlocked(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.blocked[y][x];
  }

  isWalkable(x: number, y: number): boolean {
    return this.inBounds(x, y) && !this.blocked[y][x];
  }

  getPlot(x: number, y: number): PlotState | null {
    if (!this.inBounds(x, y) || this.blocked[y][x]) return null;
    return this.plots[y][x];
  }

  /** Colore base zolla / roccia / crop per IsoGrid */
  tileFill(x: number, y: number): number {
    if (this.blocked[y][x]) return 0x4a3530;
    const plot = this.plots[y][x];
    if (plot.stage === 'empty' || !plot.seedId) {
      return soilColor((x + y) % 2 === 0);
    }
    const seed = SEEDS[plot.seedId];
    if (!seed) return soilColor((x + y) % 2 === 0);
    if (plot.stage === 'planted') return seed.colors.planted;
    if (plot.stage === 'growing') return seed.colors.growing;
    return seed.colors.grown;
  }

  tick(dt: number): boolean {
    let dirty = false;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.blocked[y][x]) continue;
        const plot = this.plots[y][x];
        if (!plot.seedId || plot.stage === 'empty' || plot.stage === 'grown') {
          continue;
        }
        const seed = SEEDS[plot.seedId];
        if (!seed) continue;
        plot.growthT += dt;
        const [t1, t2] = seed.growSeconds;
        if (plot.stage === 'planted' && plot.growthT >= t1) {
          plot.stage = 'growing';
          plot.growthT = 0;
          dirty = true;
        } else if (plot.stage === 'growing' && plot.growthT >= t2) {
          plot.stage = 'grown';
          plot.growthT = 0;
          dirty = true;
        }
      }
    }
    if (dirty) this.redraw();
    return dirty;
  }

  canPlant(x: number, y: number, seed: SeedDef): PlantResult {
    if (!this.inBounds(x, y)) {
      return { ok: false, reason: 'Fuori mappa' };
    }
    if (this.blocked[y][x]) {
      return { ok: false, reason: 'Roccia — non coltivabile' };
    }
    const plot = this.plots[y][x];
    if (plot.stage !== 'empty') {
      return { ok: false, reason: 'Zolla già occupata' };
    }

    const rule = seed.rule;
    if (rule.type === 'none') return { ok: true };

    if (rule.type === 'adjacent') {
      const has = DIRS.some(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        const p = this.getPlot(nx, ny);
        return p?.seedId === rule.seedId && p.stage !== 'empty';
      });
      if (!has) return { ok: false, reason: rule.label };
      return { ok: true };
    }

    if (rule.type === 'near_rock') {
      const onEdge =
        x === 0 || y === 0 || x === this.width - 1 || y === this.height - 1;
      const nearRock = DIRS.some(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        return this.inBounds(nx, ny) && this.blocked[ny][nx];
      });
      if (!onEdge && !nearRock) return { ok: false, reason: rule.label };
      return { ok: true };
    }

    if (rule.type === 'pattern' && rule.pattern === '2x2') {
      if (!this.fitsMais2x2(x, y, seed.id)) {
        return { ok: false, reason: rule.label };
      }
      return { ok: true };
    }

    return { ok: true };
  }

  /**
   * Mais: la cella deve appartenere ad almeno un blocco 2×2
   * dove ogni cella è vuota o già mais (stesso seed).
   */
  private fitsMais2x2(x: number, y: number, seedId: string): boolean {
    const origins: Array<[number, number]> = [
      [x, y],
      [x - 1, y],
      [x, y - 1],
      [x - 1, y - 1],
    ];
    for (const [ox, oy] of origins) {
      if (!this.inBounds(ox, oy) || !this.inBounds(ox + 1, oy + 1)) continue;
      let ok = true;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const cx = ox + dx;
          const cy = oy + dy;
          if (this.blocked[cy][cx]) {
            ok = false;
            break;
          }
          const p = this.plots[cy][cx];
          const isSelf = cx === x && cy === y;
          if (isSelf) continue;
          if (p.stage === 'empty') continue;
          if (p.seedId !== seedId) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
      }
      if (ok) return true;
    }
    return false;
  }

  plant(x: number, y: number, seed: SeedDef): PlantResult {
    const check = this.canPlant(x, y, seed);
    if (!check.ok) return check;
    const plot = this.plots[y][x];
    plot.seedId = seed.id;
    plot.stage = 'planted';
    plot.growthT = 0;
    this.redraw();
    return { ok: true };
  }

  harvest(x: number, y: number): HarvestResult {
    const plot = this.getPlot(x, y);
    if (!plot) return { ok: false, reason: 'Cella non valida' };
    if (plot.stage !== 'grown' || !plot.seedId) {
      return { ok: false, reason: 'Niente da raccogliere (serve stadio cresciuto)' };
    }
    const seed = SEEDS[plot.seedId];
    const value = seed?.sellValue ?? 0;
    const seedId = plot.seedId;
    plot.seedId = null;
    plot.stage = 'empty';
    plot.growthT = 0;
    this.redraw();
    return { ok: true, seedId, value };
  }

  reset(): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.plots[y][x] = { seedId: null, stage: 'empty', growthT: 0 };
      }
    }
    this.redraw();
  }

  /** Allarga il campo di +1 in larghezza e altezza, preservando le zolle esistenti. */
  expand(maxSize = 14): boolean {
    if (this.width >= maxSize || this.height >= maxSize) return false;
    const newW = this.width + 1;
    const newH = this.height + 1;
    const newBlocked = Array.from({ length: newH }, () =>
      Array.from({ length: newW }, () => false),
    );
    const newPlots = Array.from({ length: newH }, () =>
      Array.from({ length: newW }, (): PlotState => ({
        seedId: null,
        stage: 'empty',
        growthT: 0,
      })),
    );
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        newBlocked[y][x] = this.blocked[y][x];
        newPlots[y][x] = { ...this.plots[y][x] };
      }
    }
    this.blocked = newBlocked;
    this.plots = newPlots;
    this.width = newW;
    this.height = newH;
    this.redraw();
    return true;
  }

  stageLabel(stage: CropStage): string {
    switch (stage) {
      case 'empty':
        return 'Vuota';
      case 'planted':
        return 'Piantato';
      case 'growing':
        return 'Crescita';
      case 'grown':
        return 'Cresciuto';
    }
  }

  redraw(): void {
    // IsoGrid ridisegna le zolle; qui solo marker crop (stelo)
    this.cropsLayer.removeChildren();
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.blocked[y][x]) continue;
        const plot = this.plots[y][x];
        if (plot.stage === 'empty' || !plot.seedId) continue;
        const seed = SEEDS[plot.seedId];
        if (!seed) continue;
        const { x: sx, y: sy } = gridToScreen(x, y);
        const g = new Graphics();
        const h =
          plot.stage === 'planted' ? 4 : plot.stage === 'growing' ? 8 : 12;
        const color =
          plot.stage === 'planted'
            ? seed.colors.planted
            : plot.stage === 'growing'
              ? seed.colors.growing
              : seed.colors.grown;

        g.moveTo(sx, sy + 2);
        g.lineTo(sx, sy - h);
        g.stroke({ width: 2, color, alpha: 0.95 });

        if (plot.stage === 'grown') {
          g.circle(sx, sy - h - 2, 3);
          g.fill({ color });
        } else if (plot.stage === 'growing') {
          g.circle(sx, sy - h - 1, 2);
          g.fill({ color, alpha: 0.8 });
        }

        g.zIndex = depthKey(x, y) + 0.3;
        this.cropsLayer.addChild(g);
      }
    }
    this.cropsLayer.sortableChildren = true;
  }
}
