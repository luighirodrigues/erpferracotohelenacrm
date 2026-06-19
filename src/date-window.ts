const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type OpeningDateRange = {
  start: Date;
  end: Date;
};

export function getOlderThanCutoff(now: Date): Date {
  return new Date(now.getTime() - ONE_DAY_MS);
}

export function getOpeningDateRange(startDate: string, endDate: string, timeZone: string): OpeningDateRange {
  const startParts = parseIsoDate(startDate, "start");
  const endParts = parseIsoDate(endDate, "end");
  const start = zonedLocalMidnightToUtc(startParts.year, startParts.month, startParts.day, timeZone);
  const endExclusive = addDays(endParts, 1);
  const end = zonedLocalMidnightToUtc(endExclusive.year, endExclusive.month, endExclusive.day, timeZone);

  if (end <= start) {
    throw new Error(`Invalid opening date range: ${startDate} must be before or equal to ${endDate}`);
  }

  return { start, end };
}

export function parseIsoDate(value: string, label = "date"): { year: number; month: number; day: number } {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    throw new Error(`Invalid ${label} format: ${value}. Expected YYYY-MM-DD`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ${label}: ${value}`);
  }

  return { year, month, day };
}

function addDays(date: { year: number; month: number; day: number }, days: number): {
  year: number;
  month: number;
  day: number;
} {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + days));

  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate()
  };
}

export function getCurrentMonthWindow(now: Date, timeZone: string): OpeningDateRange {
  const { year, month } = getZonedYearMonth(now, timeZone);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  return {
    start: zonedLocalMidnightToUtc(year, month, 1, timeZone),
    end: zonedLocalMidnightToUtc(nextYear, nextMonth, 1, timeZone)
  };
}

function getZonedYearMonth(date: Date, timeZone: string): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric"
  }).formatToParts(date);

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error(`Could not calculate month window for timezone ${timeZone}`);
  }

  return { year, month };
}

function zonedLocalMidnightToUtc(year: number, month: number, day: number, timeZone: string): Date {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const firstPass = new Date(utcGuess.getTime() - getTimeZoneOffsetMs(utcGuess, timeZone));
  return new Date(utcGuess.getTime() - getTimeZoneOffsetMs(firstPass, timeZone));
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit"
  }).formatToParts(date);

  const value = parts.find((part) => part.type === "timeZoneName")?.value;
  const match = value?.match(/^GMT(?<sign>[+-])(?<hours>\d{1,2})(?::(?<minutes>\d{2}))?$/);

  if (!match?.groups) {
    throw new Error(`Could not parse timezone offset for ${timeZone}`);
  }

  const sign = match.groups.sign === "+" ? 1 : -1;
  const hours = Number(match.groups.hours);
  const minutes = Number(match.groups.minutes ?? "0");

  return sign * (hours * 60 + minutes) * 60 * 1000;
}
