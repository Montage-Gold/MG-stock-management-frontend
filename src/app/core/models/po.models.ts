/** Cycle de vie d'un bon de commande (CDC 3.7). */
export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'SENT'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CLOSED'
  | 'CANCELLED';

export const PO_STATUSES: PurchaseOrderStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'SENT',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CLOSED',
  'CANCELLED',
];

export type PurchaseOrderAction =
  | 'CREATE'
  | 'SUBMIT'
  | 'APPROVE'
  | 'REJECT'
  | 'SEND'
  | 'RECEIVE'
  | 'RECEIPT_CANCELLED'
  | 'CLOSE'
  | 'CANCEL';

/** Ligne de PO ; prix et montants en MRU. */
export interface PurchaseOrderLine {
  id: number;
  productId: number;
  productReference: string;
  productName: string;
  orderedQuantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  unitPrice: number;
  amount: number;
}

export interface PurchaseOrderHistoryEntry {
  action: PurchaseOrderAction;
  fromStatus?: PurchaseOrderStatus;
  toStatus: PurchaseOrderStatus;
  comment?: string;
  userName: string;
  changedAt: string;
}

export interface PurchaseOrder {
  id: number;
  number: string;
  supplierId: number;
  supplierName: string;
  supplierNif?: string;
  permitId?: number;
  permitCode?: string;
  permitLabel?: string;
  deliveryLocationId: number;
  deliveryLocationName: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate?: string;
  sentDate?: string;
  comment?: string;
  /** Dernier motif de rejet, d'annulation ou de clôture. */
  statusReason?: string;
  createdBy: string;
  approvedBy?: string;
  createdDate?: string;
  updatedDate?: string;
  totalAmount: number;
  orderedQuantity: number;
  receivedQuantity: number;
  /** Fiche détaillée uniquement. */
  lines?: PurchaseOrderLine[];
  history?: PurchaseOrderHistoryEntry[];
}

export interface PurchaseOrderLite {
  id: number;
  number: string;
  supplierName: string;
  status: PurchaseOrderStatus;
}

export interface PurchaseOrderRequest {
  supplierId: number;
  permitId?: number | null;
  deliveryLocationId: number;
  orderDate: string;
  expectedDate?: string | null;
  comment?: string;
  lines: { productId: number; quantity: number; unitPrice: number }[];
}

export interface ReceptionRequest {
  storageLocationId: number;
  deliveryReference?: string;
  confirmOverReceipt: boolean;
  lines: { lineId: number; quantity: number }[];
}

export interface PurchaseOrderFilters {
  search?: string;
  status?: PurchaseOrderStatus | null;
  supplierId?: number | null;
  permitId?: number | null;
  from?: string | null;
  to?: string | null;
}
