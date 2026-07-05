export type PracticeMode = 'exam' | 'practice';
export type SessionMarchType = 'march' | 'attention';
export type Strictness = 'easy' | 'normal' | 'strict';
export type SessionStatus = 'running' | 'passed' | 'failed' | 'aborted';
export type ErrorPhase = 'local' | 'global';

export interface SessionCreate {
  candidate_id: number;
  practice_mode: PracticeMode;
  march_type: SessionMarchType;
  strictness: Strictness;
}

export interface SessionOut {
  id: number;
  candidate_id: number;
  user_id: number;
  practice_mode: PracticeMode;
  march_type: SessionMarchType;
  strictness: Strictness;
  phase: string;
  status: SessionStatus;
  started_at: string;
  ended_at: string | null;
  candidate_name?: string | null;
  candidate_code?: string | null;
  score?: number | null;
  is_failed?: boolean | null;
}

export interface ErrorRecordCreate {
  criterion_id: number;
  phase: ErrorPhase;
  category: string;
  detail?: string | null;
  deduction: number;
}

export interface ErrorRecordOut {
  id: number;
  session_id: number;
  criterion_id: number;
  phase: ErrorPhase;
  category: string;
  detail: string | null;
  deduction: number;
  detected_at: string;
  has_snapshot: boolean;
  has_video: boolean;
  snapshot_id: number | null;
  video_id: number | null;
}

export interface ScoreDeductRequest {
  error_record_id: number;
  amount: number;
}

export interface ScoreOut {
  session_id: number;
  value: number;
  modified_times: number;
  is_failed: boolean;
  updated_at: string;
}

export interface SessionResultOut {
  session: SessionOut;
  score: ScoreOut | null;
  local_errors: ErrorRecordOut[];
  global_errors: ErrorRecordOut[];
}
