export type LectionaryYear = 'Year One' | 'Year Two';

export type LiturgicalDay = {
  date: string;
  year: LectionaryYear;
  season: string;
  week: string;
  day: string;
};

const WEEKDAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday'
];

const DAY_MS = 24 * 60 * 60 * 1000;

function parseCalendarDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Expected date in YYYY-MM-DD format');
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('Invalid calendar date');
  }

  return date;
}

// First Sunday of Advent: Sunday between Nov 27 and Dec 3.
export function firstAdventSunday(year: number): Date {
  const decemberThird = new Date(
    Date.UTC(year, 11, 3)
  );

  decemberThird.setUTCDate(
    3 - decemberThird.getUTCDay()
  );

  return decemberThird;
}

export function getAdventDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const calendarYear = date.getUTCFullYear();
  const adventStart = firstAdventSunday(calendarYear);
  const christmasEve = new Date(
    Date.UTC(calendarYear, 11, 24)
  );

  if (date < adventStart || date >= christmasEve) {
    return null;
  }

  const daysSinceAdvent = Math.floor(
    (date.getTime() - adventStart.getTime()) / DAY_MS
  );

  const weekNumber = Math.floor(daysSinceAdvent / 7) + 1;

  return {
    date: value,
    year: (calendarYear + 1) % 2 === 1
      ? 'Year One'
      : 'Year Two',
    season: 'Advent',
    week: `Week of ${weekNumber} Advent`,
    day: WEEKDAYS[date.getUTCDay()]
  };
}
