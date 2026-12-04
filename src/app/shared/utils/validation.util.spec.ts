import { SEED_CLINICS, SEED_PATIENTS } from '../../core/seed/demo-seed.data';
import {
  deriveRequestDecisionStatus,
  validatePriorAuthSubmission,
} from './validation.util';

describe('Prior Auth Validation & Unit Guardrails', () => {
  const clinic = SEED_CLINICS.find((c) => c.id === 'clinic-kamau')!;
  const amina = SEED_PATIENTS.find((p) => p.id === 'pat-amina')!;
  const now = new Date('2026-12-15T16:00:00.000Z');

  it('triggers a hard validation error mapped to the procedure row when units <= 0', () => {
    const { errors } = validatePriorAuthSubmission(
      {
        patientId: amina.id,
        primaryDiagnosisCode: 'M54.5',
        plannedDateOfService: '2026-12-20',
        procedures: [
          { code: '72148', requestedUnits: 1 },
          { code: '97110', requestedUnits: 0 },
        ],
      },
      clinic,
      amina,
      now,
    );

    const unitError = errors.find(
      (e) => e.field === 'requestedUnits' && e.procedureIndex === 1,
    );
    expect(unitError).toBeDefined();
    expect(unitError?.code).toBe('UNITS_NOT_POSITIVE');
  });

  it('produces a soft warning without hard errors when requested units = 45 for CPT 97110', () => {
    const { errors, highUnitWarnings } = validatePriorAuthSubmission(
      {
        patientId: amina.id,
        primaryDiagnosisCode: 'M54.5',
        plannedDateOfService: '2026-12-20',
        procedures: [{ code: '97110', requestedUnits: 45 }],
      },
      clinic,
      amina,
      now,
    );

    expect(errors).toEqual([]);
    expect(highUnitWarnings).toEqual([
      { procedureIndex: 0, code: '97110', requestedUnits: 45 },
    ]);
  });

  it('derives APPROVED, DENIED, and PARTIALLY_APPROVED atomically from procedure outcomes', () => {
    expect(deriveRequestDecisionStatus([{ status: 'APPROVED' }, { status: 'APPROVED' }])).toBe(
      'APPROVED',
    );
    expect(deriveRequestDecisionStatus([{ status: 'DENIED' }, { status: 'DENIED' }])).toBe(
      'DENIED',
    );
    expect(deriveRequestDecisionStatus([{ status: 'APPROVED' }, { status: 'DENIED' }])).toBe(
      'PARTIALLY_APPROVED',
    );
  });
});
