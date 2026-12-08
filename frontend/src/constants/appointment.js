export const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export const STATUS_FILTER_OPTIONS = [
  'All',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

export const VISIT_TYPE_FILTER_OPTIONS = ['All', 'in-person', 'video'];

export const VISIT_PROGRESSION_STEPS = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
];

export const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

// Strict monochrome black, white & grayscale status map with distinct visual treatments
export const STATUS_COLOR_MAP = {
  booked: {
    bg: '#0a0a0a',
    text: '#ffffff',
    border: '#0a0a0a',
    borderStyle: 'solid',
    label: 'booked',
  },
  'checked-in': {
    bg: '#404040',
    text: '#ffffff',
    border: '#404040',
    borderStyle: 'solid',
    label: 'checked-in',
  },
  'in-consultation': {
    bg: '#ffffff',
    text: '#0a0a0a',
    border: '#0a0a0a',
    borderStyle: 'solid',
    label: 'in-consultation',
  },
  completed: {
    bg: '#e5e5e5',
    text: '#171717',
    border: '#a3a3a3',
    borderStyle: 'solid',
    label: 'completed',
  },
  cancelled: {
    bg: '#fafafa',
    text: '#737373',
    border: '#d4d4d4',
    borderStyle: 'dashed',
    label: 'cancelled',
  },
};

export function formatDateDDMMYYYY(rawDate) {
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export function calculatePayableFee(consultationFee, visitType) {
  if (!consultationFee || Number.isNaN(Number(consultationFee))) return 0;
  const base = Number(consultationFee);
  return visitType === 'video' ? Math.round(base * 0.8) : base;
}

export function getTodayInputDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTokenRemainingSeconds(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join('')
    );
    const decoded = JSON.parse(jsonPayload);
    if (!decoded.exp) return null;
    return Math.max(0, Math.floor(decoded.exp - Date.now() / 1000));
  } catch {
    return null;
  }
}

export function formatRemainingTime(seconds) {
  if (seconds === null || seconds === undefined) return '';
  if (seconds <= 0) return 'Expired';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 1) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}
