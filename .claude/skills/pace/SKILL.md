---
name: pace
description: Weekly usage pace check. Compares the percentage of John's weekly Claude usage limit he has used with where it should be by now, on his "weekly usage targets" plan. Use when John types /pace followed by a number (e.g. "/pace 41"), or "pace 41", or asks whether his weekly usage is on track.
---

# Pace check

John's plan for his weekly Claude usage limit:

- The week resets on **Wednesday at 14:00 UK time**.
- Only **06:00 to 22:00** counts ("active hours": 16 a day, 112 a week). Overnight the
  target stands still at its 22:00 figure.
- The target rises evenly through the active hours, from 0% at the reset to 100% at the
  next reset: about 0.9% an active hour.

Claude Code can't read the usage figure itself, so John types it in: `/pace 41` means
41% of the weekly limit used.

## Steps

1. Take the number John gave (a trailing `%` is fine). If he gave none, ask for it in
   one line, and say it's shown under Settings → Usage, or in the Claude app's usage
   indicator. Don't guess.
2. Run the script. It reads the current UK time itself:

   ```
   node .claude/skills/pace/pace.mjs <number>
   ```

   (Run it from the repo's top folder.) It prints one line of JSON: `verdict` and
   `reply`. `NEED_NUMBER` means the number was missing or not 0 to 100: ask again.
   Never work the figures out in your head instead of running the script.
3. Give `reply` exactly as it is, and nothing else. It's one paragraph, all whole numbers:

   > **Saturday 8.12am.** Target now: 38%. You've used 30%, eight points less than the
   > target, which is where the plan had you yesterday at 3.30pm.

   - Used more than the target: "…eight points more than the target, which is where the
     plan has you today at 5.30pm." (a time still to come).
   - The same whole number as the target: "You've used 38%, right on target."
   - Points follow the house number rule: one to nine as words, 10 and above as digits.
   - Times follow the house style: "8.12am", "3.30pm", "4pm", "midday", "midnight".
   - The time is when the plan's target was, or will be, the figure John has used,
     rounded to the nearest quarter of an hour, never between 10pm and 6am. The day
     reads "today", "yesterday", "tomorrow", "on Thursday", or "last"/"next Wednesday".

Don't change any files, don't log anything in CLAUDE.md, and don't add advice unless
John asks. If he says the reset day or the active hours have changed, the settings are
the constants at the top of `pace.mjs`.
