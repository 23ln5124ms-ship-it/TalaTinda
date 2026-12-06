// Timestamps are stored as local store time ("YYYY-MM-DD HH:MM:SS").
// TZ_OFFSET_HOURS defaults to 8 (Philippines, no daylight saving).
function offsetMs() {
  const h = process.env.TZ_OFFSET_HOURS;
  return (h === undefined || h === '' ? 8 : Number(h)) * 3600000;
}
function now() {
  return new Date(Date.now() + offsetMs()).toISOString().slice(0, 19).replace('T', ' ');
}
function today() {
  return now().slice(0, 10);
}
function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
module.exports = { now, today, addDays };
