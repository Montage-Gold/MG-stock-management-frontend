import { LocationQuantity } from './product.models';

export interface DashboardStats {
  totalProducts: number;
  productsInAlert: number;
  totalQuantity: number;
  /** Valeur du stock en MRU, valorisée au PMP. */
  stockValue: number;
  monthlyEntries: number;
  monthlyExits: number;
}

/** Ligne de la liste de réapprovisionnement (triée par criticité côté serveur). */
export interface RestockItem {
  productId: number;
  reference: string;
  name: string;
  category: string;
  stockQuantity: number;
  minThreshold: number;
  missingQuantity: number;
  stockByLocation: LocationQuantity[];
  usualSupplierId?: number;
  usualSupplierName?: string;
  averageUnitCost: number;
}
