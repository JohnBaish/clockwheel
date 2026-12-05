// Weekly usage pace check for John's Claude plan. See SKILL.md.
// Usage: node pace.mjs <percent used> [YYYY-MM-DDTHH:MM London time, for testing]
// The week resets on Wednesday at 14:00 UK time. Only 06:00 to 22:00 counts
// ("active hours", 16 a day, 112 a week); overnight the target stands still.

const RESET_DAY = 3; // Wednesday (Sunday = 0)
const RESET_HOUR = 14;
const DAY_START = 6;
const DAY_END = 22;
const ACTIVE_MINUTES = 7 * (DAY_END - DAY_START) * 60; // 6720 = 112 hours

const arg = (process.argv[2] ?? '').replace('%', '').trim();
const used = Number(arg);
if (arg === '' || !Number.isFinite(used) || used < 0 || used > 100) {
  console.log('NEED_NUMBER');
  process.exit(0);
}

// London wall-clock time, as plain numbers (DST handled by Intl).
function londonNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return [+parts.year, +parts.month, +parts.day, +parts.hour, +parts.minute];
}
const [y, mo, d, h, mi] = process.argv[3]
  ? process.argv[3].split(/[-T:]/).map(Number)
  : londonNow();

// Work in "wall-clock milliseconds" (UTC maths on London's local figures).
// The clocks change at 01:00/02:00, outside active hours, so this is exact.
const MIN = 60_000, DAY = 86_400_000;
const now = Date.UTC(y, mo - 1, d, h, mi);
const dow = new Date(now).getUTCDay();
let reset = Date.UTC(y, mo - 1, d - ((dow - RESET_DAY + 7) % 7), RESET_HOUR);
if (reset > now) reset -= 7 * DAY;

let activeMs = 0;
for (let day = reset - (reset % DAY); day <= now; day += DAY) {
  const from = Math.max(day + DAY_START * 3_600_000, reset);
  const to = Math.min(day + DAY_END * 3_600_000, now);
  if (to > from) activeMs += to - from;
}
const target = (activeMs / MIN / ACTIVE_MINUTES) * 100;
const diff = used - target; // positive = more used than planned
const hoursPerPoint = 112 / 100;

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n) => String(n).padStart(2, '0');
const hrs = (x) => (Math.round(x * 10) / 10).toString();

console.log(JSON.stringify({
  now: `${days[dow]} ${pad(h)}:${pad(mi)}`,
  used: +used.toFixed(1),
  target: +target.toFixed(1),
  targetRounded: Math.floor(target + 0.5),
  difference: +diff.toFixed(1),
  activeHoursDifference: hrs(Math.abs(diff) * hoursPerPoint),
  verdict: Math.abs(diff) < 1 ? 'on target' : diff > 0 ? 'more than target' : 'less than target',
  activeHoursLeft: hrs(112 - activeMs / 3_600_000),
  percentLeft: +(100 - used).toFixed(1),
}));
