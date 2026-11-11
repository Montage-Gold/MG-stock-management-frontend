import { PurchaseOrderStatus } from '../../core/models/po.models';

/** Classe de badge selon le statut du PO. */
export function poStatusClass(status: PurchaseOrderStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'badge-neutral';
    case 'SUBMITTED':
      return 'badge-warning';
    case 'APPROVED':
    case 'SENT':
      return 'badge-primary';
    case 'PARTIALLY_RECEIVED':
      return 'badge-info';
    case 'RECEIVED':
    case 'CLOSED':
      return 'badge-success';
    case 'CANCELLED':
      return 'badge-danger';
  }
}

/** Pourcentage reçu / commandé (0-100). */
export function receivedPercent(ordered: number, received: number): number {
  if (!ordered) return 0;
  return Math.min(100, Math.round((received / ordered) * 100));
}
