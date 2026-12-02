import yearOne from '../data/lectionary/year-one.json';
import yearTwo from '../data/lectionary/year-two.json';
import { getAdventDay, getFixedLiturgicalDay, getEpiphanyWeekDay, getLentDay , getEasterDay , getAfterPentecostDay } from './calendar';

type ReadingEntry = {
  year: string;
  season: string;
  week?: string;
  day: string;
  title?: string;
  psalms?: {
    morning?: string[];
    evening?: string[];
  };
  lessons?: {
    first?: string;
    altFirst?: string;
    second?: string;
    gospel?: string;
  };
};

const CANONICAL_BOOKS = new Set([
  'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh',
  'Judg', 'Ruth', '1 Sam', '2 Sam', '1 Kgs',
  '2 Kgs', '1 Chr', '2 Chr', 'Ezra', 'Neh',
  'Esth', 'Job', 'Ps', 'Prov', 'Eccl',
  'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan',
  'Hos', 'Joel', 'Amos', 'Obad', 'Jonah',
  'Mic', 'Nah', 'Hab', 'Zeph', 'Hag',
  'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts',
  'Rom', '1 Cor', '2 Cor', 'Gal', 'Eph',
  'Phil', 'Col', '1 Thess', '2 Thess',
  '1 Tim', '2 Tim', 'Titus', 'Phlm',
  'Heb', 'Jas', '1 Pet', '2 Pet',
  '1 John', '2 John', '3 John',
  'Jude', 'Rev'
]);

function canonical(reference?: string): string | null {
  if (!reference) return null;

  // Match the book name before the first chapter number.
  const match = reference.match(
    /^((?:[1-3]\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)*?)\s+\(?\d/
  );

  if (!match) return null;

  return CANONICAL_BOOKS.has(match[1])
    ? reference
    : null;
}


type LessonSet = {
  first?: string;
  second?: string;
  gospel?: string;
};

function selectLessons(
  lessons?: ReadingEntry['lessons']
) {
  if (!lessons) {
    return {
      first: null,
      second: null,
      gospel: null
    };
  }

  const selected = lessons as typeof lessons & {
    morning?: LessonSet;
    evening?: LessonSet;
  };

  if (selected.morning || selected.evening) {
    return {
      morning: {
        first: canonical(selected.morning?.first),
        second: canonical(selected.morning?.second),
        gospel: canonical(selected.morning?.gospel)
      },
      evening: {
        first: canonical(selected.evening?.first),
        second: canonical(selected.evening?.second),
        gospel: canonical(selected.evening?.gospel)
      }
    };
  }

  return {
    first: canonical(selected.first),
    second: canonical(selected.second),
    gospel: canonical(selected.gospel)
  };
}

export function getDailyReadings(date: string) {
  const calendar =
    getAdventDay(date) ??
    getEpiphanyWeekDay(date) ??
    getFixedLiturgicalDay(date) ??
    getLentDay(date) ??
    getEasterDay(date) ??
    getAfterPentecostDay(date);

  if (!calendar) return getChristmasHolyDay(date);

  const entries = (
    calendar.year === 'Year One'
      ? yearOne
      : yearTwo
  ) as ReadingEntry[];

  const entry = entries.find(
    (item) =>
      item.season === calendar.season &&
      (item.week ?? '') === (calendar.week ?? '') &&
      (
        calendar.entryTitle
          ? item.title === calendar.entryTitle
          : item.day === calendar.day
      )
  );

  if (!entry) return null;

  return {
    ...calendar,
    title: entry.title ?? null,
    psalms: {
      morning: entry.psalms?.morning ?? [],
      evening: entry.psalms?.evening ?? []
    },
    lessons: selectLessons(entry.lessons)
  };
}


// Two Christmas observances omitted from the ordinary
// two-year dataset. References follow the 1979 BCP
// Daily Office Holy Days table (canonical books only).
function getChristmasHolyDay(date: string) {
  const day = date.slice(5);
  if (!['12-26', '12-27', '12-28'].includes(day)) return null;

  const year = Number(date.slice(0, 4));

  const common = {
    date,
    year: (year + 1) % 2 === 1 ? 'Year One' : 'Year Two',
    season: 'Christmas',
    week: 'Christmas Day and Following',
    day: `Dec ${Number(day.slice(3))}`
  };

  if (day === '12-26') {
    return {
      ...common,
      title: 'Saint Stephen, Deacon and Martyr',
      psalms: {
        morning: ['28', '30'],
        evening: ['118']
      },
      lessons: {
        morning: {
          first: '2 Chr 24:17–22',
          second: 'Acts 6:1–7',
          gospel: null
        },
        evening: {
          first: null,
          second: 'Acts 7:59–8:8',
          gospel: null
        }
      }
    };
  }

  if (day === '12-27') {
    return {
      ...common,
      title: 'Saint John, Apostle and Evangelist',
      psalms: {
        morning: ['97', '98'],
        evening: ['145']
      },
      lessons: {
        morning: {
          first: 'Prov 8:22–30',
          second: 'John 13:20–35',
          gospel: null
        },
        evening: {
          first: 'Isa 44:1–8',
          second: '1 John 5:1–12',
          gospel: null
        }
      }
    };
  }

  return {
    ...common,
    title: 'The Holy Innocents',
    psalms: {
      morning: ['2', '26'],
      evening: ['19', '126']
    },
    lessons: {
      morning: {
        first: 'Isa 49:13–23',
        second: 'Matt 18:1–14',
        gospel: null
      },
      evening: {
        first: 'Isa 54:1–13',
        second: 'Mark 10:13–16',
        gospel: null
      }
    }
  };
}
