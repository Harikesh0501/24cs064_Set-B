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

export const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

export const STATUS_COLOR_MAP = {
  booked: {
    bg: '#dbeafe',
    text: '#1d4ed8',
    border: '#93c5fd',
    label: 'booked',
  },
  'checked-in': {
    bg: '#ccfbf1',
    text: '#0f766e',
    border: '#5eead4',
    label: 'checked-in',
  },
  'in-consultation': {
    bg: '#ffedd5',
    text: '#c2410c',
    border: '#fdba74',
    label: 'in-consultation',
  },
  completed: {
    bg: '#dcfce7',
    text: '#15803d',
    border: '#86efac',
    label: 'completed',
  },
  cancelled: {
    bg: '#f1f5f9',
    text: '#475569',
    border: '#cbd5e1',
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
