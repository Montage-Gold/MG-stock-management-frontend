/** Quantité disponible d'un produit dans un lieu de stockage. */
export interface LocationQuantity {
  storageLocationId: number;
  storageLocationName: string;
  quantity: number;
}

/** Montants en MRU. Le stock et le PMP sont calculés par le backend, jamais saisis. */
export interface Product {
  id: number;
  reference: string;
  legacyReference?: string;
  name: string;
  description?: string;
  categoryId: number;
  category: string;
  categoryCode: string;
  stockQuantity: number;
  stockByLocation: LocationQuantity[];
  minThreshold: number;
  /** Prix moyen pondéré (PMP), en lecture seule. */
  averageUnitCost: number;
  stockValue: number;
  inAlert: boolean;
  createdDate?: string;
  updatedDate?: string;
}

/** Vue allégée : listes déroulantes et recherche avec suggestions. */
export interface ProductLite {
  id: number;
  reference: string;
  name: string;
  description?: string;
  category?: string;
  stockQuantity: number;
  /** Renseigné par la recherche avec suggestions (GET /products/suggest). */
  stockByLocation?: LocationQuantity[];
}

export interface ProductRequest {
  name: string;
  description?: string;
  categoryId: number;
  minThreshold: number;
}

export interface ProductFilters {
  search?: string;
  categoryId?: number | null;
  storageLocationId?: number | null;
  inAlert?: boolean | null;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

/** Résultat d'un import Excel, avec les erreurs ligne par ligne. */
export interface ImportReport {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
}
