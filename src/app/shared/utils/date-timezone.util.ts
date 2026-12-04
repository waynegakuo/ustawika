const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MAX_ADVANCE_DAYS = 365;

/**
 * Returns today's calendar date (YYYY-MM-DD) in the specified IANA timezone.
 */
export function getTodayInTimezone(ianaTimezone: string, now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: ianaTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error(`Unable to compute date in timezone: ${ianaTimezone}`);
  }

  return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(isoDate: string): boolean {
  const match = ISO_DATE_REGEX.exec(isoDate);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Adds a number of calendar days to a YYYY-MM-DD date using pure UTC arithmetic
 * so local machine timezone or DST transitions never shift the result.
 */
export function addCalendarDays(isoDate: string, days: number): string {
  const match = ISO_DATE_REGEX.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }

  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);

  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats YYYY-MM-DD into a human-friendly clinical date (e.g., "Dec 31, 2026")
 * without local timezone off-by-one drift.
 */
export function formatIsoDateForDisplay(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(utcDate);
}

export interface DateWindowValidationResult {
  valid: boolean;
  todayInClinicTz: string;
  maxAllowedDate: string;
  reason?: 'INVALID_FORMAT' | 'IN_THE_PAST' | 'EXCEEDS_MAX_WINDOW';
}

/**
 * Validates that a Planned Date of Service falls within [today, today + 365 days]
 * relative to the submitting clinic's IANA timezone.
 */
export function validateDateWindowInTimezone(
  plannedDate: string,
  clinicTimezone: string,
  now: Date = new Date(),
): DateWindowValidationResult {
  const todayInClinicTz = getTodayInTimezone(clinicTimezone, now);
  const maxAllowedDate = addCalendarDays(todayInClinicTz, MAX_ADVANCE_DAYS);

  if (!isValidIsoDate(plannedDate)) {
    return {
      valid: false,
      todayInClinicTz,
      maxAllowedDate,
      reason: 'INVALID_FORMAT',
    };
  }

  if (plannedDate < todayInClinicTz) {
    return {
      valid: false,
      todayInClinicTz,
      maxAllowedDate,
      reason: 'IN_THE_PAST',
    };
  }

  if (plannedDate > maxAllowedDate) {
    return {
      valid: false,
      todayInClinicTz,
      maxAllowedDate,
      reason: 'EXCEEDS_MAX_WINDOW',
    };
  }

  return {
    valid: true,
    todayInClinicTz,
    maxAllowedDate,
  };
}

/**
 * Checks whether a validated YYYY-MM-DD date falls within [coverageStart, coverageEnd] inclusive.
 */
export function isDateWithinCoverage(
  plannedDate: string,
  coverageStart: string,
  coverageEnd: string,
): boolean {
  if (!isValidIsoDate(plannedDate)) {
    return false;
  }
  return plannedDate >= coverageStart && plannedDate <= coverageEnd;
}
