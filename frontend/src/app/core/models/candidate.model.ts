import { Gender } from './auth.model';

export type CandidateType = 'soldier' | 'officer';
export type CandidateStatus = 'active' | 'inactive';

export interface PersonInfo {
  full_name: string;
  gender: Gender;
  age?: number | null;
  rank?: string | null;
  insignia?: string | null;
}

export interface SoldierExtra {
  service_year?: number | null;
}

export interface OfficerExtra {
  position_title?: string | null;
}

export interface CandidateCreate {
  candidate_code: string;
  unit: string;
  candidate_type: CandidateType;
  person: PersonInfo;
  soldier?: SoldierExtra | null;
  officer?: OfficerExtra | null;
}

export interface CandidateUpdate {
  unit?: string | null;
  status?: CandidateStatus | null;
  person?: PersonInfo | null;
  soldier?: SoldierExtra | null;
  officer?: OfficerExtra | null;
}

export interface CandidateOut {
  id: number;
  candidate_code: string;
  unit: string;
  candidate_type: CandidateType;
  status: CandidateStatus;
  created_at: string;
  full_name: string;
  gender: Gender;
  age: number | null;
  rank: string | null;
  service_year?: number | null;
  position_title?: string | null;
}

export interface CandidateListResponse {
  total: number;
  items: CandidateOut[];
}

export interface ImportPreviewRow {
  row: number;
  candidate_code: string;
  full_name: string;
  unit: string;
  candidate_type: string;
  rank?: string | null;
  gender: string;
  error?: string | null;
}

export interface ImportPreviewResponse {
  total: number;
  valid: number;
  errors: number;
  rows: ImportPreviewRow[];
}

export interface ImportConfirmRequest {
  rows: ImportPreviewRow[];
}

export interface ImportConfirmResult {
  created: number;
  skipped: number;
}
