import { mulberry32 } from './svg.mjs';

/**
 * Generate deterministic sample data when profile/data/github.json is absent.
 * Never claims to be real; cards display a "Sample data" label whenever isSample is true.
 */
export function buildSampleGithubData(config) {
  const rand = mulberry32(20261216);
  const weeks = [];
  const totalWeeks = 53;
  const endDate = new Date('2026-12-15T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(endDate.getUTCDate() - (totalWeeks * 7 - 1));

  // Align startDate to Sunday (weekday 0)
  const offset = startDate.getUTCDay();
  startDate.setUTCDate(startDate.getUTCDate() - offset);

  let totalContributions = 0;
  const cursor = new Date(startDate);

  // Inject a clear 19-day longest streak around weeks 26..28 and a 5-day current streak.
  for (let w = 0; w < totalWeeks; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const dayIndex = w * 7 + d;
      let count = 0;

      if (dayIndex >= 180 && dayIndex <= 198) {
        count = 2 + Math.floor(rand() * 7);
      } else if (dayIndex >= totalWeeks * 7 - 6 && dayIndex <= totalWeeks * 7 - 2) {
        count = 1 + Math.floor(rand() * 4);
      } else if (dayIndex < totalWeeks * 7 - 1) {
        const roll = rand();
        if (roll > 0.62) count = 1 + Math.floor(rand() * 2);
        if (roll > 0.84) count = 3 + Math.floor(rand() * 5);
        if (roll > 0.94) count = 8 + Math.floor(rand() * 6);
      }

      totalContributions += count;
      days.push({
        contributionCount: count,
        date: dateStr,
        weekday: d
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username: config.username || 'developer',
    stats: {
      commits: 418,
      pullRequests: 27,
      issues: 14,
      stars: 19,
      repos: 16,
      followers: 12
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 54000, percentage: 54 },
      { name: 'TypeScript', color: '#3178C6', size: 19000, percentage: 19 },
      { name: 'JavaScript', color: '#F1E05A', size: 14000, percentage: 14 },
      { name: 'HTML', color: '#E34C26', size: 8000, percentage: 8 },
      { name: 'CSS', color: '#563D7C', size: 5000, percentage: 5 }
    ],
    calendar: {
      totalContributions,
      weeks
    }
  };
}

/**
 * Format an ISO YYYY-MM-DD date into a compact human-readable label like "Jul 14, 2026".
 */
export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

/**
 * Compute total contributions, current streak, longest streak, and exact dates
 * from a GitHub contributionCalendar structure.
 */
export function computeStreaks(calendar) {
  const days = [];
  for (const week of calendar?.weeks ?? []) {
    for (const day of week.contributionDays ?? []) {
      days.push(day);
    }
  }

  if (days.length === 0) {
    return {
      totalContributions: calendar?.totalContributions ?? 0,
      currentStreak: 0,
      currentStart: null,
      currentEnd: null,
      longestStreak: 0,
      longestStart: null,
      longestEnd: null,
      longestDates: new Set(),
      rangeStart: null,
      rangeEnd: null
    };
  }

  let longestStreak = 0;
  let longestStartIdx = -1;
  let longestEndIdx = -1;

  let run = 0;
  let runStart = 0;
  for (let i = 0; i < days.length; i += 1) {
    if ((days[i].contributionCount ?? 0) > 0) {
      if (run === 0) runStart = i;
      run += 1;
      if (run >= longestStreak) {
        longestStreak = run;
        longestStartIdx = runStart;
        longestEndIdx = i;
      }
    } else {
      run = 0;
    }
  }

  const longestDates = new Set();
  if (longestStartIdx >= 0 && longestEndIdx >= longestStartIdx) {
    for (let i = longestStartIdx; i <= longestEndIdx; i += 1) {
      longestDates.add(days[i].date);
    }
  }

  // Current streak: allow today (the very last day) to still be 0 if user hasn't committed today yet.
  let endIdx = days.length - 1;
  if (endIdx > 0 && (days[endIdx].contributionCount ?? 0) === 0 && (days[endIdx - 1].contributionCount ?? 0) > 0) {
    endIdx -= 1;
  }

  let currentStreak = 0;
  let currentStartIdx = -1;
  let currentEndIdx = -1;
  for (let i = endIdx; i >= 0; i -= 1) {
    if ((days[i].contributionCount ?? 0) > 0) {
      if (currentStreak === 0) currentEndIdx = i;
      currentStartIdx = i;
      currentStreak += 1;
    } else {
      break;
    }
  }

  return {
    totalContributions: calendar?.totalContributions ?? days.reduce((s, d) => s + (d.contributionCount ?? 0), 0),
    currentStreak,
    currentStart: currentStartIdx >= 0 ? days[currentStartIdx].date : null,
    currentEnd: currentEndIdx >= 0 ? days[currentEndIdx].date : null,
    longestStreak,
    longestStart: longestStartIdx >= 0 ? days[longestStartIdx].date : null,
    longestEnd: longestEndIdx >= 0 ? days[longestEndIdx].date : null,
    longestDates,
    rangeStart: days[0].date,
    rangeEnd: days[days.length - 1].date
  };
}
