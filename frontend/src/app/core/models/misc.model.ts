export interface AudioTrackOut {
  id: number;
  name: string;
  note: string | null;
  file_path: string;
  duration_seconds: number;
}

export interface SearchHistoryOut {
  id: number;
  keyword: string;
  screen_context: string;
  used_at: string;
}

export interface FeedbackCreate {
  content: string;
  rating?: number | null;
}

export interface FeedbackOut {
  id: number;
  user_id: number;
  content: string;
  rating: number | null;
  software_version: string;
  created_at: string;
  username: string | null;
}

export interface LogEntryOut {
  id: number;
  level: string;
  source: string;
  message: string;
  session_id: number | null;
  user_id: number | null;
  runtime_mode: string;
  created_at: string;
  username: string | null;
}
