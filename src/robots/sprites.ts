import { Assets, Rectangle, Texture } from 'pixi.js';
import type { Facing } from '../core/types';

export type UnitKind = 'drone' | 'rover';

const COLS = 4;
const ROWS = 4;
const DISPLAY_SIZE = 56;

/** Sheet rows → Facing N/E/S/W */
const FACING_ROW: Record<Facing, number> = {
  0: 3, // N → back-right
  1: 0, // E → front-right
  2: 1, // S → front-left
  3: 2, // W → back-left
};

export interface UnitAtlas {
  kind: UnitKind;
  sheet: Texture;
  frames: Texture[][]; // [row][col]
  displaySize: number;
}

const cache = new Map<UnitKind, UnitAtlas>();

const SHEET_URL: Record<UnitKind, string> = {
  drone: `${import.meta.env.BASE_URL}assets/drone_spritesheet.png`,
  rover: `${import.meta.env.BASE_URL}assets/rover_spritesheet.png`,
};

export async function loadUnitAtlas(kind: UnitKind): Promise<UnitAtlas> {
  const hit = cache.get(kind);
  if (hit) return hit;

  const sheet = (await Assets.load(SHEET_URL[kind])) as Texture;
  const cellW = Math.floor(sheet.width / COLS);
  const cellH = Math.floor(sheet.height / ROWS);

  const frames: Texture[][] = [];
  for (let row = 0; row < ROWS; row++) {
    const rowFrames: Texture[] = [];
    for (let col = 0; col < COLS; col++) {
      const frame = new Rectangle(col * cellW, row * cellH, cellW, cellH);
      const tex = new Texture({
        source: sheet.source,
        frame,
      });
      rowFrames.push(tex);
    }
    frames.push(rowFrames);
  }

  const atlas: UnitAtlas = { kind, sheet, frames, displaySize: DISPLAY_SIZE };
  cache.set(kind, atlas);
  return atlas;
}

export async function preloadUnitAtlases(): Promise<void> {
  await Promise.all([loadUnitAtlas('drone'), loadUnitAtlas('rover')]);
}

export function facingToRow(facing: Facing): number {
  return FACING_ROW[facing];
}

export function frameCount(): number {
  return COLS;
}
