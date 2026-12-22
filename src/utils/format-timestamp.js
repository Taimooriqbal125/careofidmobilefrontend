export function formatTimestamp(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})( |T)(\d{2}):(\d{2}):\d{2}(?:\.\d+)?(Z)?$/.exec(value || '');
  if (!match) return value || 'Unavailable';
  const [, year, month, day, separator, hour, minute, utc] = match;
  if ((separator === 'T') !== !!utc) return value;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthName = months[Number(month) - 1];
  const hours = Number(hour);
  if (!monthName || hours > 23 || Number(minute) > 59 || Number(day) < 1 || Number(day) > 31) return value;
  return `${monthName} ${Number(day)}, ${year} at ${hours % 12 || 12}:${minute} ${hours < 12 ? 'AM' : 'PM'}${utc ? ' UTC' : ''}`;
}
