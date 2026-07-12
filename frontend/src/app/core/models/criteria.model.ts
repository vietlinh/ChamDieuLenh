/** Mã loại động tác lấy từ bảng march_types; null = áp dụng cho mọi loại. */
export type MarchType = string | null;

export interface CriteriaCreate {
  content: string;
  action: string;
  weight: number;
  category: string;
  march_type: MarchType;
  is_active: boolean;
}

export interface CriteriaUpdate {
  content?: string | null;
  action?: string | null;
  weight?: number | null;
  category?: string | null;
  march_type?: MarchType;
  is_active?: boolean | null;
}

export interface CriteriaOut {
  id: number;
  content: string;
  action: string;
  weight: number;
  category: string;
  march_type: MarchType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
