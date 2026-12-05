// Weekly usage pace check for John's Claude plan. See SKILL.md.
// Usage: node pace.mjs <percent used> [YYYY-MM-DDTHH:MM London time, for testing]
// The week resets on Wednesday at 14:00 UK time. Only 06:00 to 22:00 counts
// ("active hours", 16 a day, 112 a week); overnight the target stands still.
// Prints one line of JSON; "reply" is the finished one-paragraph answer.

const RESET_DAY = 3; // Wednesday (Sunday = 0)
const RESET_HOUR = 14;
const DAY_START = 6;
const DAY_END = 22;
const ACTIVE_MINUTES = 7 * (DAY_END - DAY_START) * 60; // 6720 = 112 hours
const ROUND_TO = 15; // the matching time is given to the nearest quarter of an hour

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
const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000;
const now = Date.UTC(y, mo - 1, d, h, mi);
const dow = new Date(now).getUTCDay();
let reset = Date.UTC(y, mo - 1, d - ((dow - RESET_DAY + 7) % 7), RESET_HOUR);
if (reset > now) reset -= 7 * DAY;
const nextReset = reset + 7 * DAY;

// The active stretches of this week, in order: [from, to] for each day.
const stretches = [];
for (let day = reset - (reset % DAY); day < nextReset; day += DAY) {
  const from = Math.max(day + DAY_START * HOUR, reset);
  const to = Math.min(day + DAY_END * HOUR, nextReset);
  if (to > from) stretches.push([from, to]);
}

// Target now: share of the week's active minutes gone by.
let activeMs = 0;
for (const [from, to] of stretches) activeMs += Math.max(0, Math.min(to, now) - from);
const target = (activeMs / MIN / ACTIVE_MINUTES) * 100;
const diff = used - target; // positive = more used than planned

// When the plan's target is (or was) equal to the figure used.
function whenPlanReaches(percent) {
  let left = (percent / 100) * ACTIVE_MINUTES * MIN;
  for (const [from, to] of stretches) {
    if (left <= to - from) {
      let t = Math.round((from + left) / (ROUND_TO * MIN)) * ROUND_TO * MIN;
      return Math.min(Math.max(t, from), to); // never outside that day's active hours
    }
    left -= to - from;
  }
  return nextReset;
}

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n) => String(n).padStart(2, '0');

// House style times: "2.30pm", "4pm", "midday", "midnight".
function clock(t) {
  const dt = new Date(t), hh = dt.getUTCHours(), mm = dt.getUTCMinutes();
  if (hh === 12 && mm === 0) return 'midday';
  if (hh === 0 && mm === 0) return 'midnight';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}${mm ? '.' + pad(mm) : ''}${hh < 12 ? 'am' : 'pm'}`;
}
function dayWord(t) {
  const gap = Math.round((t - (t % DAY) - (now - (now % DAY))) / DAY);
  const name = days[new Date(t).getUTCDay()];
  if (gap === 0) return 'today';
  if (gap === -1) return 'yesterday';
  if (gap === 1) return 'tomorrow';
  if (gap === -7) return `last ${name}`;
  if (gap === 7) return `next ${name}`;
  return `on ${name}`;
}

// Judge by the whole numbers shown, so the figures and the wording always agree.
const pts = Math.abs(Math.round(target) - Math.round(used));
// House number rule: one to nine as words, 10 and above as digits.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ptsText = `${pts < 10 ? WORDS[pts] : pts} point${pts === 1 ? '' : 's'}`;
const usedText = `You've used ${Math.round(used)}%`;
let verdict, rest;
if (pts === 0) {
  verdict = 'on target';
  rest = `${usedText}, right on target.`;
} else {
  const when = whenPlanReaches(used);
  const at = `${dayWord(when)} at ${clock(when)}`;
  if (diff > 0) {
    verdict = 'more than target';
    rest = `${usedText}, ${ptsText} more than the target, which is where the plan has you ${at}.`;
  } else {
    verdict = 'less than target';
    rest = `${usedText}, ${ptsText} less than the target, which is where the plan had you ${at}.`;
  }
}
const reply = `**${days[dow]} ${clock(now)}.** Target now: ${Math.round(target)}%. ${rest}`;

console.log(JSON.stringify({ verdict, reply }));
