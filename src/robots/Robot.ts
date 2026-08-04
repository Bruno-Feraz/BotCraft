import { Container, Graphics, Sprite } from 'pixi.js';
import { gridToScreen, depthKey } from '../core/iso';
import type { Command, Facing } from '../core/types';
import { FACING_DELTA } from '../core/types';
import {
  facingToRow,
  frameCount,
  type UnitAtlas,
  type UnitKind,
} from './sprites';

const MAX_COMMANDS = 24;
const MOVE_DURATION_DRONE = 0.28;
const MOVE_DURATION_ROVER = 0.812; // +40% più lento rispetto a 0.58
const TURN_DURATION_DRONE = 0.16;
const TURN_DURATION_ROVER = 0.28;
const WAIT_DURATION = 0.3;
const FRAME_RATE_IDLE = 6;
const FRAME_RATE_MOVE = 12;

export type RobotPhase = 'idle' | 'moving' | 'turning' | 'waiting';

export class Robot {
  readonly id: string;
  readonly name: string;
  readonly kind: UnitKind;
  readonly color: number;
  readonly view = new Container();
  readonly maxCommands = MAX_COMMANDS;

  gridX: number;
  gridY: number;
  facing: Facing;
  commands: Command[] = [];
  script = '';
  selected = false;

  phase: RobotPhase = 'idle';
  commandIndex = 0;
  private animT = 0;
  private animDuration = 0;
  private fromX = 0;
  private fromY = 0;
  private toX = 0;
  private toY = 0;
  private targetFacing: Facing = 0;

  private atlas: UnitAtlas;
  private sprite: Sprite;
  private selectRing: Graphics;
  private frameIndex = 0;
  private frameTimer = 0;
  private bobPhase = Math.random() * Math.PI * 2;

  constructor(
    id: string,
    name: string,
    kind: UnitKind,
    atlas: UnitAtlas,
    x: number,
    y: number,
    facing: Facing,
    color: number,
  ) {
    this.id = id;
    this.name = name;
    this.kind = kind;
    this.atlas = atlas;
    this.gridX = x;
    this.gridY = y;
    this.facing = facing;
    this.color = color;

    this.selectRing = new Graphics();
    // Rover: sempre colonna 0 (pose ferma). Nessun ciclo frame.
    this.sprite = new Sprite(atlas.frames[facingToRow(facing)][0]);
    this.sprite.anchor.set(0.5, 0.72);
    const scale = atlas.displaySize / Math.max(this.sprite.texture.width, 1);
    this.sprite.scale.set(scale);

    this.view.addChild(this.selectRing, this.sprite);
    this.refreshSprite();
    this.syncPosition();
  }

  get memoryLeft(): number {
    return this.maxCommands - this.commands.length;
  }

  addCommand(cmd: Command): boolean {
    if (this.commands.length >= this.maxCommands) return false;
    this.commands.push(cmd);
    return true;
  }

  setCommands(commands: Command[]): void {
    this.commands = commands.slice(0, this.maxCommands);
    this.commandIndex = 0;
    this.phase = 'idle';
  }

  clearCommands(): void {
    this.commands = [];
    this.commandIndex = 0;
  }

  setSelected(value: boolean): void {
    this.selected = value;
    this.drawSelectRing();
  }

  resetTo(x: number, y: number, facing: Facing): void {
    this.gridX = x;
    this.gridY = y;
    this.facing = facing;
    this.phase = 'idle';
    this.commandIndex = 0;
    this.animT = 0;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.refreshSprite();
    this.syncPosition();
  }

  tryStartCommand(
    isWalkable: (x: number, y: number) => boolean,
    actions?: {
      onPlant?: (robot: Robot) => void;
      onHarvest?: (robot: Robot) => void;
    },
  ): boolean {
    if (this.phase !== 'idle') return true;
    if (this.commands.length === 0) return false;

    const cmd = this.commands[this.commandIndex % this.commands.length];
    switch (cmd.type) {
      case 'move_forward': {
        const { dx, dy } = FACING_DELTA[this.facing];
        const nx = this.gridX + dx;
        const ny = this.gridY + dy;
        this.fromX = this.gridX;
        this.fromY = this.gridY;
        if (isWalkable(nx, ny)) {
          this.toX = nx;
          this.toY = ny;
          this.phase = 'moving';
          this.animT = 0;
          this.animDuration =
            this.kind === 'rover' ? MOVE_DURATION_ROVER : MOVE_DURATION_DRONE;
        } else {
          this.phase = 'waiting';
          this.animT = 0;
          this.animDuration = WAIT_DURATION * 0.5;
        }
        break;
      }
      case 'turn_left':
        this.targetFacing = ((this.facing + 3) % 4) as Facing;
        this.phase = 'turning';
        this.animT = 0;
        this.animDuration =
          this.kind === 'rover' ? TURN_DURATION_ROVER : TURN_DURATION_DRONE;
        break;
      case 'turn_right':
        this.targetFacing = ((this.facing + 1) % 4) as Facing;
        this.phase = 'turning';
        this.animT = 0;
        this.animDuration =
          this.kind === 'rover' ? TURN_DURATION_ROVER : TURN_DURATION_DRONE;
        break;
      case 'plant':
        actions?.onPlant?.(this);
        this.phase = 'waiting';
        this.animT = 0;
        this.animDuration = WAIT_DURATION * 0.7;
        break;
      case 'harvest':
      case 'collect':
        actions?.onHarvest?.(this);
        this.phase = 'waiting';
        this.animT = 0;
        this.animDuration = WAIT_DURATION * 0.7;
        break;
      case 'wait':
      default:
        this.phase = 'waiting';
        this.animT = 0;
        this.animDuration = WAIT_DURATION;
        break;
    }
    return true;
  }

  /** Visual tick — always runs. */
  tickVisual(dt: number, simRunning: boolean): void {
    if (this.kind === 'rover') {
      const moving = simRunning && this.phase === 'moving';
      
      if (moving) {
        // In movimento: anima le ruote
        this.frameTimer += dt;
        const frameDur = 1 / FRAME_RATE_MOVE;
        while (this.frameTimer >= frameDur) {
          this.frameTimer -= frameDur;
          this.frameIndex = (this.frameIndex + 1) % frameCount();
          this.refreshSprite();
        }
        // Niente bob durante movimento
        this.sprite.y = 0;
      } else {
        // Idle: frame 0 + bob minimo
        if (this.frameIndex !== 0) {
          this.frameIndex = 0;
          this.frameTimer = 0;
          this.refreshSprite();
        }
        this.bobPhase += dt * 2.5;
        this.sprite.y = Math.sin(this.bobPhase) * 0.4;
      }
      return;
    }

    // Drone: eliche + hover
    const moving = simRunning && this.phase === 'moving';
    this.frameTimer += dt;
    const rate = moving ? FRAME_RATE_MOVE : FRAME_RATE_IDLE;
    const frameDur = 1 / rate;
    while (this.frameTimer >= frameDur) {
      this.frameTimer -= frameDur;
      this.frameIndex = (this.frameIndex + 1) % frameCount();
      this.refreshSprite();
    }

    this.bobPhase += dt * (moving ? 10 : 5);
    this.sprite.y = Math.sin(this.bobPhase) * (moving ? 1.75 : 2.45);
  }

  update(
    dt: number,
    isWalkable: (x: number, y: number) => boolean,
    actions?: {
      onPlant?: (robot: Robot) => void;
      onHarvest?: (robot: Robot) => void;
    },
  ): void {
    if (this.phase === 'idle') {
      this.tryStartCommand(isWalkable, actions);
      return;
    }

    this.animT += dt;
    const t = Math.min(1, this.animT / this.animDuration);

    if (this.phase === 'moving') {
      // Rover: movimento lineare senza ease
      const progress = this.kind === 'rover' ? t : easeInOut(t);
      const gx = this.fromX + (this.toX - this.fromX) * progress;
      const gy = this.fromY + (this.toY - this.fromY) * progress;
      const screen = gridToScreen(gx, gy);
      this.view.x = screen.x;
      this.view.y = screen.y;
      this.view.zIndex = depthKey(gx, gy) + 0.5;
    }

    if (t >= 1) {
      this.finishCommand();
    }
  }

  private finishCommand(): void {
    if (this.phase === 'moving') {
      this.gridX = this.toX;
      this.gridY = this.toY;
      this.syncPosition();
    } else if (this.phase === 'turning') {
      this.facing = this.targetFacing;
      this.refreshSprite();
    }

    this.phase = 'idle';
    this.commandIndex = (this.commandIndex + 1) % Math.max(1, this.commands.length);
  }

  syncPosition(): void {
    const screen = gridToScreen(this.gridX, this.gridY);
    this.view.x = screen.x;
    this.view.y = screen.y;
    this.view.zIndex = depthKey(this.gridX, this.gridY) + 0.5;
  }

  private refreshSprite(): void {
    const row = facingToRow(this.facing);
    this.sprite.texture = this.atlas.frames[row][this.frameIndex];
    this.drawSelectRing();
  }

  private drawSelectRing(): void {
    this.selectRing.clear();
    if (!this.selected) return;
    this.selectRing.ellipse(0, 10, 22, 10);
    this.selectRing.stroke({ width: 2, color: 0xf0c14b, alpha: 0.9 });
  }

  containsPoint(localX: number, localY: number): boolean {
    const r = this.atlas.displaySize * 0.45;
    return localX * localX + (localY + 4) * (localY + 4) < r * r;
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
