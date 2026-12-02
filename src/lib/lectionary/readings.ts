import yearOne from '../data/lectionary/year-one.json';
import yearTwo from '../data/lectionary/year-two.json';
import { getAdventDay } from './calendar';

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

export function getDailyReadings(date: string) {
  const calendar = getAdventDay(date);

  if (!calendar) return null;

  const entries = (
    calendar.year === 'Year One'
      ? yearOne
      : yearTwo
  ) as ReadingEntry[];

  const entry = entries.find(
    (item) =>
      item.season === calendar.season &&
      item.week === calendar.week &&
      item.day === calendar.day
  );

  if (!entry) return null;

  return {
    ...calendar,
    title: entry.title ?? null,
    psalms: {
      morning: entry.psalms?.morning ?? [],
      evening: entry.psalms?.evening ?? []
    },
    lessons: {
      first: canonical(entry.lessons?.first),
      second: canonical(entry.lessons?.second),
      gospel: canonical(entry.lessons?.gospel)
    }
  };
}
