/** Bản đồ dịch nhãn enum sang tiếng Việt dùng chung toàn ứng dụng. */

export const GENDER_LABELS: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

export const CANDIDATE_TYPE_LABELS: Record<string, string> = {
  soldier: 'Chiến sĩ',
  officer: 'Sĩ quan',
};

export const CANDIDATE_STATUS_LABELS: Record<string, string> = {
  active: 'Đang hoạt động',
  inactive: 'Ngừng',
};

export const PRACTICE_MODE_LABELS: Record<string, string> = {
  exam: 'Thi (tính điểm)',
  practice: 'Luyện tập',
};

export const MARCH_TYPE_LABELS: Record<string, string> = {
  march: 'Đi đều',
  attention: 'Nghiêm / Nghỉ',
  both: 'Cả hai',
};

export const STRICTNESS_LABELS: Record<string, string> = {
  easy: 'Dễ',
  normal: 'Bình thường',
  strict: 'Nghiêm ngặt',
};

export const SESSION_STATUS_LABELS: Record<string, string> = {
  running: 'Đang chấm',
  passed: 'Đạt',
  failed: 'Không đạt',
  aborted: 'Đã hủy',
};

export const PHASE_LABELS: Record<string, string> = {
  local: 'Cục bộ (từng động tác)',
  global: 'Tổng thể (toàn bài)',
};

export type Severity =
  | 'success'
  | 'info'
  | 'warn'
  | 'danger'
  | 'secondary'
  | 'contrast';

export function sessionStatusSeverity(status: string): Severity {
  switch (status) {
    case 'passed':
      return 'success';
    case 'failed':
      return 'danger';
    case 'running':
      return 'info';
    default:
      return 'secondary';
  }
}

export function scoreSeverity(score: number | null | undefined): Severity {
  if (score == null) return 'secondary';
  if (score >= 80) return 'success';
  if (score >= 50) return 'warn';
  return 'danger';
}

export function label(map: Record<string, string>, key: string | null | undefined): string {
  if (!key) return '—';
  return map[key] ?? key;
}
