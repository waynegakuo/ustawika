import { SEED_CLINICS, SEED_PATIENTS } from '../../core/seed/demo-seed.data';
import {
  addCalendarDays,
  getTodayInTimezone,
  isDateWithinCoverage,
  validateDateWindowInTimezone,
  validatePriorAuthSubmission,
} from './index';

describe('Timezone-Aware Date & Coverage Window Validation', () => {
  const hawaiiClinic = SEED_CLINICS.find((c) => c.id === 'clinic-maui')!;
  const eastCoastClinic = SEED_CLINICS.find((c) => c.id === 'clinic-kamau')!;

  it('allows late-night Hawaii clinic submission for "today" HST even when EST/UTC is next day', () => {
    // 2026-12-15 10:30 PM HST === 2026-12-16 03:30 AM EST === 2026-12-16T08:30:00.000Z
    const lateNightHst = new Date('2026-12-16T08:30:00.000Z');

    expect(getTodayInTimezone('Pacific/Honolulu', lateNightHst)).toBe('2026-12-15');
    expect(getTodayInTimezone('America/New_York', lateNightHst)).toBe('2026-12-16');

    const hawaiiResult = validateDateWindowInTimezone(
      '2026-12-15',
      hawaiiClinic.ianaTimezone,
      lateNightHst,
    );
    expect(hawaiiResult.valid).toBe(true);

    // Same date is already in the past for the Maine (EST) clinic
    const eastCoastResult = validateDateWindowInTimezone(
      '2026-12-15',
      eastCoastClinic.ianaTimezone,
      lateNightHst,
    );
    expect(eastCoastResult.valid).toBe(false);
    expect(eastCoastResult.reason).toBe('IN_THE_PAST');
  });

  it('rejects service dates exceeding today + 365 days in clinic timezone', () => {
    const now = new Date('2026-12-15T18:00:00.000Z');
    const maxAllowed = addCalendarDays('2026-12-15', 365);
    const tooFar = addCalendarDays('2026-12-15', 366);

    expect(validateDateWindowInTimezone(maxAllowed, 'America/New_York', now).valid).toBe(true);
    const overLimit = validateDateWindowInTimezone(tooFar, 'America/New_York', now);
    expect(overLimit.valid).toBe(false);
    expect(overLimit.reason).toBe('EXCEEDS_MAX_WINDOW');
  });

  it('rejects submission when coverage expires before Planned Date of Service and highlights plannedDateOfService', () => {
    // Patient Marcus has active coverage through Dec 31, 2026
    const marcus = SEED_PATIENTS.find((p) => p.id === 'pat-marcus')!;
    const dec15 = new Date('2026-12-15T17:00:00.000Z');

    expect(isDateWithinCoverage('2027-01-10', marcus.coverageStart, marcus.coverageEnd)).toBe(
      false,
    );

    const { errors } = validatePriorAuthSubmission(
      {
        patientId: marcus.id,
        primaryDiagnosisCode: 'M54.5',
        plannedDateOfService: '2027-01-10',
        procedures: [{ code: '72148', requestedUnits: 1 }],
      },
      eastCoastClinic,
      marcus,
      dec15,
    );

    const dateError = errors.find((e) => e.field === 'plannedDateOfService');
    expect(dateError).toBeDefined();
    expect(dateError?.code).toBe('COVERAGE_INACTIVE');
    expect(dateError?.message).toContain('lapses prior to the Planned Date of Service');
  });
});
