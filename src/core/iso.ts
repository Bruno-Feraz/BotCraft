/** Tile size in screen pixels (isometric diamond). */
export const TILE_W = 64;
export const TILE_H = 32;

export interface GridPos {
  x: number;
  y: number;
}

export interface ScreenPos {
  x: number;
  y: number;
}

/** Grid → screen (isometric). */
export function gridToScreen(gx: number, gy: number): ScreenPos {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

/** Screen → grid (approximate, for click picking). */
export function screenToGrid(sx: number, sy: number): GridPos {
  const gx = sy / TILE_H + sx / TILE_W;
  const gy = sy / TILE_H - sx / TILE_W;
  return {
    x: Math.round(gx),
    y: Math.round(gy),
  };
}

/** Depth sort key (higher = drawn later / in front). */
export function depthKey(gx: number, gy: number): number {
  return gx + gy;
}
