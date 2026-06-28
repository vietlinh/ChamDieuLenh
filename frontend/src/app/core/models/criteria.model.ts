export type CriteriaPhase = 'local' | 'global';
export type MarchType = 'march' | 'attention' | 'both';

export interface CriteriaCreate {
  content: string;
  action: string;
  weight: number;
  phase: CriteriaPhase;
  category: string;
  march_type: MarchType;
  is_active: boolean;
}

export interface CriteriaUpdate {
  content?: string | null;
  action?: string | null;
  weight?: number | null;
  phase?: CriteriaPhase | null;
  category?: string | null;
  march_type?: MarchType | null;
  is_active?: boolean | null;
}

export interface CriteriaOut {
  id: number;
  content: string;
  action: string;
  weight: number;
  phase: CriteriaPhase;
  category: string;
  march_type: MarchType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
