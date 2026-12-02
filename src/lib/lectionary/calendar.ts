import { ashWednesday, easterSunday } from "./easter";
export type LectionaryYear = 'Year One' | 'Year Two';

export type LiturgicalDay = {
  date: string;
  year: LectionaryYear;
  season: string;
  week?: string;
  day: string;
  entryTitle?: string;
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

// Fixed-date readings in the Christmas and Epiphany seasons.
export function getFixedLiturgicalDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const dayOfMonth = date.getUTCDate();

  const adventYear = month === 1 ? year - 1 : year;

  const lectionaryYear: LectionaryYear =
    (adventYear + 1) % 2 === 1
      ? 'Year One'
      : 'Year Two';

  const weekday = WEEKDAYS[date.getUTCDay()];
  const dayLabel = `${month === 12 ? 'Dec' : 'Jan'} ${dayOfMonth}`;

  // Christmas Day, Holy Name and Epiphany take precedence.
  if (
    (month === 12 && dayOfMonth === 25) ||
    (month === 1 && dayOfMonth === 1)
  ) {
    return {
      date: value,
      year: lectionaryYear,
      season: 'Christmas',
      week: 'Christmas Day and Following',
      day: dayLabel
    };
  }

  if (month === 1 && dayOfMonth === 6) {
    return {
      date: value,
      year: lectionaryYear,
      season: 'Epiphany',
      week: 'The Epiphany and Following',
      day: dayLabel
    };
  }

  // Distinguish the two Sundays after Christmas.
  if (
    weekday === 'Sunday' &&
    (
      (month === 12 && dayOfMonth > 25) ||
      (month === 1 && dayOfMonth < 6)
    )
  ) {
    const christmas = new Date(
      Date.UTC(adventYear, 11, 25)
    );

    const firstSunday = new Date(christmas);
    firstSunday.setUTCDate(
      25 + ((7 - christmas.getUTCDay()) % 7 || 7)
    );

    const daysAfterFirst = Math.round(
      (date.getTime() - firstSunday.getTime()) /
      DAY_MS
    );

    const entryTitle = daysAfterFirst === 0
      ? 'The First Sunday after Christmas'
      : daysAfterFirst === 7
        ? 'The Second Sunday after Christmas'
        : null;

    if (entryTitle) {
      return {
        date: value,
        year: lectionaryYear,
        season: 'Christmas',
        week: 'Christmas Day and Following',
        day: 'Sunday',
        entryTitle
      };
    }
  }

  const christmasFixed =
    (month === 12 &&
      [24, 29, 30, 31].includes(dayOfMonth)) ||
    (month === 1 &&
      [2, 3, 4, 5].includes(dayOfMonth));

  if (
    christmasFixed &&
    (dayLabel === 'Dec 24' || weekday !== 'Sunday')
  ) {
    return {
      date: value,
      year: lectionaryYear,
      season: month === 12 && dayOfMonth === 24
        ? 'Advent'
        : 'Christmas',
      week: month === 12 && dayOfMonth === 24
        ? 'Week of 4 Advent'
        : 'Christmas Day and Following',
      day: dayLabel
    };
  }

  if (
    month === 1 &&
    dayOfMonth >= 7 &&
    dayOfMonth <= 12 &&
    weekday !== 'Sunday'
  ) {
    return {
      date: value,
      year: lectionaryYear,
      season: 'Epiphany',
      week: 'The Epiphany and Following',
      day: dayLabel
    };
  }

  return null;
}

// Regular weeks after Epiphany.
// Initially supports the First Week of Epiphany.
export function getEpiphanyWeekDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const year = date.getUTCFullYear();

  const epiphany = new Date(Date.UTC(year, 0, 6));
  const ash = ashWednesday(year);

  // First Sunday after January 6.
  const firstSunday = new Date(epiphany);
  firstSunday.setUTCDate(
    6 + ((7 - epiphany.getUTCDay()) % 7 || 7)
  );

  // The Last Sunday after Epiphany is the Sunday
  // immediately preceding Ash Wednesday.
  const lastSunday = new Date(ash);
  lastSunday.setUTCDate(
    lastSunday.getUTCDate() - 3
  );

  if (date < firstSunday || date >= ash) {
    return null;
  }

  let week: string;

  if (date >= lastSunday) {
    week = 'Week of Last Epiphany';
  } else {
    const daysSince = Math.floor(
      (date.getTime() - firstSunday.getTime()) / DAY_MS
    );

    const weekNumber = Math.floor(daysSince / 7) + 1;
    week = `Week of ${weekNumber} Epiphany`;
  }

  const adventYear = year - 1;

  return {
    date: value,
    year: (adventYear + 1) % 2 === 1
      ? 'Year One'
      : 'Year Two',
    season: 'Epiphany',
    week,
    day: WEEKDAYS[date.getUTCDay()]
  };
}

// Lent begins on Ash Wednesday and ends before Easter Sunday.
export function getLentDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const year = date.getUTCFullYear();

  const ash = ashWednesday(year);
  const easter = easterSunday(year);

  if (date < ash || date >= easter) {
    return null;
  }

  const adventYear = year - 1;

  const lectionaryYear: LectionaryYear =
    (adventYear + 1) % 2 === 1
      ? 'Year One'
      : 'Year Two';

  const day = WEEKDAYS[date.getUTCDay()];

  // Ash Wednesday through the following Saturday.
  const firstSunday = new Date(
    ash.getTime() + 4 * DAY_MS
  );

  if (date < firstSunday) {
    return {
      date: value,
      year: lectionaryYear,
      season: 'Lent',
      week: 'Ash Wednesday and Following',
      day
    };
  }

  // Palm Sunday begins Holy Week.
  const palmSunday = new Date(
    easter.getTime() - 7 * DAY_MS
  );

  if (date >= palmSunday) {
    return {
      date: value,
      year: lectionaryYear,
      season: 'Lent',
      week: 'Holy Week',
      day
    };
  }

  const daysSinceFirstSunday = Math.floor(
    (date.getTime() - firstSunday.getTime()) / DAY_MS
  );

  const weekNumber =
    Math.floor(daysSinceFirstSunday / 7) + 1;

  return {
    date: value,
    year: lectionaryYear,
    season: 'Lent',
    week: `Week of ${weekNumber} Lent`,
    day
  };
}

// Easter Sunday through Pentecost Sunday.
export function getEasterDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const year = date.getUTCFullYear();
  const easter = easterSunday(year);

  const daysSinceEaster = Math.round(
    (date.getTime() - easter.getTime()) / DAY_MS
  );

  // Easter through Pentecost, inclusive.
  if (daysSinceEaster < 0 || daysSinceEaster > 49) {
    return null;
  }

  const lectionaryYear: LectionaryYear =
    year % 2 === 1 ? 'Year One' : 'Year Two';

  const day = WEEKDAYS[date.getUTCDay()];

  let week: string;

  if (daysSinceEaster === 49) {
    week = 'Pentecost';
  } else if (daysSinceEaster < 7) {
    week = 'Easter Week';
  } else {
    const weekNumber =
      Math.floor(daysSinceEaster / 7) + 1;

    week = `Week of ${weekNumber} Easter`;
  }

  return {
    date: value,
    year: lectionaryYear,
    season: 'Easter',
    week,
    day
  };
}

// The Season after Pentecost uses date-based Propers.
// Proper 1 corresponds to the Sunday closest to May 11,
// with subsequent Propers spaced seven days apart.
export function getAfterPentecostDay(
  value: string
): LiturgicalDay | null {
  const date = parseCalendarDate(value);
  const year = date.getUTCFullYear();
  const pentecost = new Date(
    easterSunday(year).getTime() + 49 * DAY_MS
  );
  const advent = firstAdventSunday(year);

  if (date <= pentecost || date >= advent) {
    return null;
  }

  const weekday = date.getUTCDay();
  const day = WEEKDAYS[weekday];

  const lectionaryYear: LectionaryYear =
    year % 2 === 1 ? 'Year One' : 'Year Two';

  const base = {
    date: value,
    year: lectionaryYear,
    season: 'The Season after Pentecost',
    day
  };

  const trinity = new Date(
    pentecost.getTime() + 7 * DAY_MS
  );

  // Saturday evening preceding Trinity Sunday.
  if (date.getTime() === trinity.getTime() - DAY_MS) {
    return { ...base, entryTitle: 'Eve of Trinity Sunday' };
  }

  if (date.getTime() === trinity.getTime()) {
    return {
      ...base,
      entryTitle:
        'The First Sunday after Pentecost: Trinity Sunday'
    };
  }

  // Find the Sunday starting this calendar week.
  const weekSunday = new Date(
    date.getTime() - weekday * DAY_MS
  );

  // Sunday closest to May 11.
  const may11 = new Date(Date.UTC(year, 4, 11));
  const offset = may11.getUTCDay();

  const closestSunday = new Date(
    may11.getTime() -
    (offset <= 3 ? offset : offset - 7) * DAY_MS
  );

  const proper = 1 + Math.round(
    (weekSunday.getTime() - closestSunday.getTime()) /
    (7 * DAY_MS)
  );

  if (proper < 1 || proper > 29) {
    return null;
  }

  return {
    ...base,
    week: `Proper ${proper}`
  };
}
