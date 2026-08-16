export interface SnapshotUploadResponse {
  id: number;
  error_record_id: number;
  image_path: string;
  captured_at: string;
  file_size_kb: number | null;
}

export interface VideoUploadResponse {
  id: number;
  error_record_id: number;
  video_path: string;
  start_offset: number;
  end_offset: number;
  file_size_mb: number | null;
  created_at: string;
}

/** Camera thứ hai: chỉ lưu file, không có bản ghi DB riêng nên không có id. */
export interface SecondarySnapshotUploadResponse {
  error_record_id: number;
  image_path: string;
  file_size_kb: number | null;
}

export interface EvidenceOut {
  id: number;
  type: string;
  path: string;
  error_record_id: number;
}
