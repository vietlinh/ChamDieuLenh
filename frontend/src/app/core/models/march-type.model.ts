export interface MarchTypeOut {
  id: number;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
}

export interface MarchTypeCreate {
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
}

export interface MarchTypeUpdate {
  label?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
}
