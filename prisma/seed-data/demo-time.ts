/** Datumswerte der Demodaten relativ zu „heute“, damit zeitabhängige Zustände
 * nach jedem Seed-Lauf testbar sind (#531). Negative `days` = Vergangenheit. */
export function demoDate(days: number, hour = 12, minute = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date;
}
