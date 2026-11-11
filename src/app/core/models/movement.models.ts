export type MovementType = 'IN' | 'OUT';

/** Montants en MRU. */
export interface StockMovement {
  id: number;
  productId: number;
  productName: string;
  productReference: string;
  type: MovementType;
  quantity: number;
  storageLocationId: number;
  storageLocationName: string;
  permitId?: number;
  permitCode?: string;
  permitLabel?: string;
  purchaseOrderId?: number;
  purchaseOrderNumber?: string;
  reason?: string;
  externalReference?: string;
  supplierId?: number;
  supplierNif?: string;
  supplierName?: string;
  recipient?: string;
  /** Prix de valorisation : prix d'entrée, ou PMP en vigueur pour une sortie. */
  unitPrice: number;
  totalValue: number;
  userId: number;
  userName: string;
  userFullName: string;
  reversesId?: number;
  reversedById?: number;
  movementDate: string;
}

export interface StockMovementRequest {
  productId: number;
  type: MovementType;
  quantity: number;
  storageLocationId: number;
  permitId?: number;
  reason?: string;
  externalReference?: string;
  supplierId?: number;
  recipient?: string;
  unitPrice?: number;
}

export interface MovementFilters {
  productId?: number | null;
  type?: MovementType | null;
  storageLocationId?: number | null;
  permitId?: number | null;
  /** Entrées issues des réceptions d'un PO. */
  purchaseOrderId?: number | null;
  userId?: number | null;
  /** Dates ISO (yyyy-MM-dd), bornes incluses. */
  from?: string | null;
  to?: string | null;
}

/** Auteur de mouvements (filtre « utilisateur »). */
export interface MovementAuthor {
  id: number;
  username: string;
  fullName: string;
}
