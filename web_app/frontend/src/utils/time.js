/**
 * Format any ISO string, Date, or epoch timestamp into Indian Standard Time (IST / Asia/Kolkata).
 */
export function formatIST(value, options = {}) {
  if (!value) return '—';
  try {
    let input = value;
    // Normalize naive ISO strings from PostgreSQL/Python (without Z or offset) as UTC
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(input.trim())) {
      input = input.trim().replace(' ', 'T') + 'Z';
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) return String(value);

    const formatted = date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      ...options,
    });
    return `${formatted} IST`;
  } catch {
    return String(value);
  }
}

export function formatISTTimeOnly(value) {
  if (!value) return '—';
  try {
    let input = value;
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(input.trim())) {
      input = input.trim().replace(' ', 'T') + 'Z';
    }
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) return String(value);
    return `${date.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })} IST`;
  } catch {
    return String(value);
  }
}
