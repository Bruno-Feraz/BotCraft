export type Facing = 0 | 1 | 2 | 3; // N E S W in iso space

export type CommandType =
  | 'move_forward'
  | 'turn_left'
  | 'turn_right'
  | 'wait'
  | 'plant'
  | 'harvest'
  | 'collect'
  | 'attack';

export interface Command {
  type: CommandType;
}

export type SimState = 'idle' | 'running' | 'paused';

export const FACING_DELTA: Record<Facing, { dx: number; dy: number }> = {
  0: { dx: 0, dy: -1 }, // N
  1: { dx: 1, dy: 0 },  // E
  2: { dx: 0, dy: 1 },  // S
  3: { dx: -1, dy: 0 }, // W
};

export const FACING_LABEL: Record<Facing, string> = {
  0: 'N',
  1: 'E',
  2: 'S',
  3: 'W',
};

export const COMMAND_LABEL: Record<CommandType, string> = {
  move_forward: '↑ Avanti',
  turn_left: '↺ Sinistra',
  turn_right: '↻ Destra',
  wait: '⏸ Attendi',
  plant: '🌱 Pianta',
  harvest: '🌾 Raccogli',
  collect: '⬡ Raccogli',
  attack: '⚔ Attacca',
};
