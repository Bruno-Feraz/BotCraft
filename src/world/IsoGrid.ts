import { Container, Graphics } from 'pixi.js';
import { TILE_H, TILE_W, gridToScreen, depthKey } from '../core/iso';
import type { FarmField } from '../farming/FarmField';
import { soilColor, soilStroke } from '../farming/seeds';

export class IsoGrid {
  width: number;
  height: number;
  readonly view = new Container();
  private tiles = new Container();
  private blocked: boolean[][];
  private farm: FarmField | null = null;

  constructor(width: number, height: number, blockedCells: Array<[number, number]> = []) {
    this.width = width;
    this.height = height;
    this.blocked = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => false),
    );
    for (const [x, y] of blockedCells) {
      if (this.inBounds(x, y)) this.blocked[y][x] = true;
    }
    this.view.addChild(this.tiles);
    this.draw();
  }

  attachFarm(farm: FarmField): void {
    this.farm = farm;
    this.syncSizeFromFarm();
    this.draw();
  }

  syncSizeFromFarm(): void {
    if (!this.farm) return;
    this.width = this.farm.width;
    this.height = this.farm.height;
  }

  expand(maxSize = 14): boolean {
    if (!this.farm) return false;
    const ok = this.farm.expand(maxSize);
    if (!ok) return false;
    this.syncSizeFromFarm();
    this.draw();
    return true;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  isWalkable(x: number, y: number): boolean {
    if (this.farm) return this.farm.isWalkable(x, y);
    return this.inBounds(x, y) && !this.blocked[y][x];
  }

  setBlocked(x: number, y: number, value: boolean): void {
    if (!this.inBounds(x, y)) return;
    this.blocked[y][x] = value;
    this.draw();
  }

  /** Ridisegna le zolle (chiamare dopo crescita/plant/harvest) */
  refresh(): void {
    this.draw();
  }

  private draw(): void {
    this.tiles.removeChildren();

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const { x: sx, y: sy } = gridToScreen(x, y);
        const g = new Graphics();
        const alt = (x + y) % 2 === 0;
        const isRock = this.farm ? this.farm.isBlocked(x, y) : this.blocked[y][x];
        const fill = this.farm
          ? this.farm.tileFill(x, y)
          : isRock
            ? 0x4a3530
            : soilColor(alt);

        g.poly([
          sx, sy - TILE_H / 2,
          sx + TILE_W / 2, sy,
          sx, sy + TILE_H / 2,
          sx - TILE_W / 2, sy,
        ]);
        g.fill({ color: fill });
        g.stroke({
          width: 1.5,
          color: isRock ? 0x2a1810 : soilStroke(),
          alpha: 0.85,
        });

        // Bordo zolla terra
        if (!isRock) {
          g.moveTo(sx, sy - TILE_H / 2);
          g.lineTo(sx + TILE_W / 2, sy);
          g.stroke({ width: 1, color: 0x8a6a45, alpha: 0.25 });
        }

        g.zIndex = depthKey(x, y);
        this.tiles.addChild(g);
      }
    }

    this.tiles.sortableChildren = true;
  }
}
