export type CropStage = 'empty' | 'planted' | 'growing' | 'grown';

export type PlantRule =
  | { type: 'none' }
  | { type: 'adjacent'; seedId: string; label: string }
  | { type: 'pattern'; pattern: '2x2'; label: string }
  | { type: 'near_rock'; label: string };

export interface SeedDef {
  id: string;
  name: string;
  description: string;
  /** Costo in punti per acquistare 1 seme */
  buyCost: number;
  /** Punti guadagnati al harvest */
  sellValue: number;
  /** Colori per i 3 stadi (piantato, crescita, cresciuto) */
  colors: {
    planted: number;
    growing: number;
    grown: number;
  };
  /** Secondi per passare planted→growing e growing→grown */
  growSeconds: [number, number];
  rule: PlantRule;
  /** Livello minimo richiesto (farming-1, farming-2…) */
  unlockLevel: string;
}

export interface PlotState {
  seedId: string | null;
  stage: CropStage;
  growthT: number;
}

export interface PlantResult {
  ok: boolean;
  reason?: string;
}

export interface HarvestResult {
  ok: boolean;
  seedId?: string;
  value?: number;
  reason?: string;
}
