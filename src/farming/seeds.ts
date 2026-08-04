import type { SeedDef } from './types';

export const SEEDS: Record<string, SeedDef> = {
  grano: {
    id: 'grano',
    name: 'Grano',
    description: 'Seme base. Nessuna regola speciale — ideale per iniziare.',
    buyCost: 5,
    sellValue: 12,
    colors: {
      planted: 0x6b8f3a,
      growing: 0xb8a84a,
      grown: 0xe8c84a,
    },
    growSeconds: [7, 10],
    rule: { type: 'none' },
    unlockLevel: 'farm',
  },
  pomodoro: {
    id: 'pomodoro',
    name: 'Pomodoro',
    description: 'Richiede almeno un Grano adiacente (N/E/S/W) al momento della semina.',
    buyCost: 18,
    sellValue: 45,
    colors: {
      planted: 0x3a7a3a,
      growing: 0xd4783a,
      grown: 0xe8352a,
    },
    growSeconds: [9, 12],
    rule: {
      type: 'adjacent',
      seedId: 'grano',
      label: 'Serve un Grano adiacente',
    },
    unlockLevel: 'farm',
  },
  mais: {
    id: 'mais',
    name: 'Mais',
    description:
      'Deve formare (o completare) un blocco 2×2 di Mais: le 4 celle del blocco devono essere vuote o già Mais.',
    buyCost: 28,
    sellValue: 80,
    colors: {
      planted: 0x8a9a3a,
      growing: 0xc8d84a,
      grown: 0xffe066,
    },
    growSeconds: [10, 14],
    rule: {
      type: 'pattern',
      pattern: '2x2',
      label: 'Pattern 2×2 di Mais',
    },
    unlockLevel: 'farm',
  },
  fungo: {
    id: 'fungo',
    name: 'Fungo',
    description: 'Deve essere piantato accanto a una roccia (cella bloccata) o sul bordo della mappa.',
    buyCost: 45,
    sellValue: 140,
    colors: {
      planted: 0x5a3a6a,
      growing: 0x8a4a9a,
      grown: 0xc86adf,
    },
    growSeconds: [12, 16],
    rule: {
      type: 'near_rock',
      label: 'Accanto a roccia o sul bordo',
    },
    unlockLevel: 'farm',
  },
};

export const SEED_ORDER = ['grano', 'pomodoro', 'mais', 'fungo'] as const;

export const MAX_FIELD_SIZE = 14;

export function expandFieldCost(expandCount: number): number {
  return 50 + expandCount * 40;
}

export function unlockedSeeds(_levelId?: string): SeedDef[] {
  return SEED_ORDER.map((id) => SEEDS[id]);
}

export function soilColor(alt: boolean): number {
  return alt ? 0x5c4030 : 0x6b4a35;
}

export function soilStroke(): number {
  return 0x3a2818;
}
