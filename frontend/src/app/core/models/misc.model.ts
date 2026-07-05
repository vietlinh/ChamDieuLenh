export interface AudioTrackOut {
  id: number;
  track_type: string;
  march_type: string;
  phase: string;
  practice_mode: string;
  file_path: string;
  duration_seconds: number;
  content_key: string;
  is_active: boolean;
}

export interface AudioResolveOut {
  command: AudioTrackOut | null;
  music: AudioTrackOut | null;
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
}
