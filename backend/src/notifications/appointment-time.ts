// MySQL DATE/TIME are wall-clock strings in Asia/Manila (UTC+08:00).
export function appointmentTime(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)) return null;
  const value = new Date(date + 'T' + time + '+08:00');
  if (!Number.isFinite(value.getTime())) return null;
  if (new Date(value.getTime() + 8 * 3600000).toISOString().slice(0, 10) !== date) return null;
  return value;
}
export function appointmentMessage(type: string, service: string, date: string, time: string): string | null {
  const value = appointmentTime(date, time);
  if (!value) return null;
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', year: 'numeric', month: 'long', day: 'numeric' }).format(value);
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit', hour12: true }).format(value);
  return (type === 'Reminder' ? 'Reminder' : 'Confirmation') + ': You have a ' + service + ' appointment on ' + day + ', at ' + clock + '.';
}
