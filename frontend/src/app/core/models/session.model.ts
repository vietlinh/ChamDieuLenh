export type PracticeMode = 'exam' | 'practice';
/** Mã loại động tác trong bảng march_types (cấu hình động, không còn enum cứng). */
export type SessionMarchType = string;
export type Strictness = 'easy' | 'normal' | 'strict';
export type SessionStatus = 'running' | 'passed' | 'failed' | 'aborted';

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
  status: SessionStatus;
  started_at: string;
  ended_at: string | null;
  candidate_name?: string | null;
  candidate_code?: string | null;
  score?: number | null;
  is_failed?: boolean | null;
}

export type ErrorRecordStatus = 'pending' | 'confirmed' | 'dismissed';

export interface ErrorRecordCreate {
  /** null = mốc lỗi: đánh dấu thời điểm trước, gán tiêu chí barem ở khâu review. */
  criterion_id?: number | null;
  detail?: string | null;
  /** Giây tính từ lúc bấm nút quay video của phiên. */
  offset_seconds?: number | null;
  /** true: ghi lỗi + trừ điểm ngay (server tra weight từ barem); false: chờ khâu review. */
  auto_confirm?: boolean;
}

export interface ErrorRecordOut {
  id: number;
  session_id: number;
  /** null khi là mốc lỗi chưa gán tiêu chí. */
  criterion_id: number | null;
  category: string | null;
  criterion_action: string | null;
  detail: string | null;
  deduction: number;
  status: ErrorRecordStatus;
  detected_at: string;
  offset_seconds: number | null;
  has_snapshot: boolean;
  has_video: boolean;
  snapshot_id: number | null;
  video_id: number | null;
}

/** Quyết định của người chấm cho một mốc lỗi ở khâu review. */
export interface SessionReviewItem {
  error_record_id: number;
  /** null = bỏ qua mốc này (không tính lỗi, không trừ điểm). */
  criterion_id: number | null;
  detail?: string | null;
}

export interface SessionReviewIn {
  items: SessionReviewItem[];
  /** true: chốt điểm xong kết thúc luôn phiên chấm. */
  complete: boolean;
}

export interface ScoreOut {
  session_id: number;
  value: number;
  modified_times: number;
  is_failed: boolean;
  updated_at: string;
}

export interface ErrorRecordResultOut {
  error: ErrorRecordOut;
  score: ScoreOut | null;
}

export interface SessionVideoOut {
  id: number;
  session_id: number;
  duration_seconds: number | null;
  file_size_mb: number | null;
  created_at: string;
}

export interface SessionResultOut {
  session: SessionOut;
  score: ScoreOut | null;
  errors: ErrorRecordOut[];
  /** Video ghi hình toàn bộ phiên (nếu có) — tách riêng khỏi minh chứng theo lỗi. */
  video: SessionVideoOut | null;
}
