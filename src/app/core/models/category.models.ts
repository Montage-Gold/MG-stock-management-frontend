export interface Category {
  id: number;
  name: string;
  /** Code court unique, préfixe des références produits (ex. INF). */
  code: string;
  description?: string;
  createdDate?: string;
}

export interface CategoryRequest {
  name: string;
  code: string;
  description?: string;
}
