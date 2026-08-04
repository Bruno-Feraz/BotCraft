import type { UnitKind } from './sprites';

export interface UnitShopItem {
  kind: UnitKind;
  name: string;
  baseCost: number;
  stepCost: number;
  description: string;
}

/** Rover base; drone più veloce → base più alta. Ogni acquisto alza il prezzo. */
export const UNIT_SHOP: UnitShopItem[] = [
  {
    kind: 'rover',
    name: 'Rover',
    baseCost: 70,
    stepCost: 40,
    description: 'Terrestre, più lento. Ogni pezzo costa di più del precedente.',
  },
  {
    kind: 'drone',
    name: 'Drone',
    baseCost: 130,
    stepCost: 65,
    description: 'Più veloce del rover. Ogni pezzo costa di più del precedente.',
  },
];

export function unitShopItem(kind: UnitKind): UnitShopItem | undefined {
  return UNIT_SHOP.find((u) => u.kind === kind);
}

export function unitPrice(kind: UnitKind, ownedCount: number): number {
  const item = unitShopItem(kind);
  if (!item) return 0;
  return item.baseCost + ownedCount * item.stepCost;
}
