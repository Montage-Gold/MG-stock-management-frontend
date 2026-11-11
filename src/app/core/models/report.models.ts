import { MovementType } from './movement.models';

/** Critères du rapport (CDC 3.6), identiques à ceux de l'historique des mouvements. */
export interface ReportFilters {
  /** Dates ISO (yyyy-MM-dd), bornes incluses. */
  from?: string | null;
  to?: string | null;
  permitIds?: number[];
  productId?: number | null;
  categoryId?: number | null;
  storageLocationId?: number | null;
  type?: MovementType | null;
}

export interface ReportTotals {
  movementCount: number;
  inQuantity: number;
  inValue: number;
  outQuantity: number;
  outValue: number;
  netQuantity: number;
  netValue: number;
}

/**
 * Ligne de synthèse : par produit (key = référence, label = nom, detail = catégorie)
 * ou par permit (key = code, label = libellé). Les identifiants ne sont pas traduits.
 */
export interface ReportLine {
  id: number;
  key: string;
  label?: string;
  detail?: string;
  movementCount: number;
  inQuantity: number;
  inValue: number;
  outQuantity: number;
  outValue: number;
  netQuantity: number;
  netValue: number;
}

export interface ReportSummary {
  totals: ReportTotals;
  byProduct: ReportLine[];
  byPermit: ReportLine[];
}
