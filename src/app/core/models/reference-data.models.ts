/** Lieu de stockage (NKTT, Zouerate, Camp...). */
export interface StorageLocation {
  id: number;
  name: string;
  active: boolean;
  createdDate?: string;
}

export interface StorageLocationRequest {
  name: string;
}

/** Permit fourni par Montage Gold, obligatoire pour une sortie. */
export interface Permit {
  id: number;
  code: string;
  label?: string;
  active: boolean;
  /** Utilisé par des mouvements : suppression impossible, désactivation seulement. */
  used: boolean;
  createdDate?: string;
}

export interface PermitRequest {
  code: string;
  label?: string;
  active: boolean;
}
