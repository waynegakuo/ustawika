import { TestBed } from '@angular/core/testing';
import { SEED_PERSONAS } from '../../core/seed/demo-seed.data';
import { ApiError } from '../models';
import {
  PriorAuthApiService,
  REQUESTS_STORAGE_KEY,
  SIMULATED_LATENCY_MS,
} from './prior-auth-api.service';

describe('PriorAuthApiService', () => {
  let api: PriorAuthApiService;

  const kamauClinic = SEED_PERSONAS.find((p) => p.id === 'user-clinic-kamau')!;
  const nurseSarah = SEED_PERSONAS.find((p) => p.id === 'user-rev-sarah')!;
  const drOmondi = SEED_PERSONAS.find((p) => p.id === 'user-rev-omondi')!;
  const drPatel = SEED_PERSONAS.find((p) => p.id === 'user-rev-patel')!;
  const patientAmina = SEED_PERSONAS.find((p) => p.id === 'user-member-amina')!;
  const opsAdmin = SEED_PERSONAS.find((p) => p.id === 'user-ops-admin')!;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: SIMULATED_LATENCY_MS, useValue: 0 }],
    });
    api = TestBed.inject(PriorAuthApiService);
  });

  it('requires explicit confirmation for 45 units (CPT 97110) and succeeds once confirmed', async () => {
    const now = new Date('2026-12-15T16:00:00.000Z');
    const basePayload = {
      patientId: 'pat-amina',
      primaryDiagnosisCode: 'M54.5',
      plannedDateOfService: '2026-12-22',
      procedures: [{ code: '97110', requestedUnits: 45 }],
    };

    await expect(api.submitPriorAuth(kamauClinic, basePayload, now)).rejects.toMatchObject({
      status: 422,
      code: 'HIGH_UNITS_CONFIRMATION_REQUIRED',
    });

    const created = await api.submitPriorAuth(
      kamauClinic,
      { ...basePayload, highUnitAcknowledged: true },
      now,
    );

    expect(created.status).toBe('UNASSIGNED');
    expect(created.procedures[0].requestedUnits).toBe(45);
    expect(created.auditLog).toHaveLength(1);
    expect(created.auditLog[0].eventType).toBe('SUBMITTED');
  });

  it('blocks Dr. Omondi (treating physician for Patient Amina) with 403 Conflict', async () => {
    const aminaUnassignedId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

    expect(api.hasConflictForReviewer(drOmondi, 'pat-amina')).toBe(true);
    expect(api.hasConflictForReviewer(nurseSarah, 'pat-amina')).toBe(false);

    await expect(api.claimRequest(drOmondi, aminaUnassignedId)).rejects.toMatchObject({
      status: 403,
      code: 'CONFLICT_OF_INTEREST',
    });
  });

  it('locks claimed requests, enforces atomic partial approval with mandatory denial reasons, and enforces immutability', async () => {
    const aminaUnassignedId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

    const claimed = await api.claimRequest(nurseSarah, aminaUnassignedId);
    expect(claimed.status).toBe('CLAIMED');
    expect(claimed.assignedReviewerId).toBe(nurseSarah.id);

    // Another reviewer cannot claim an already claimed request
    await expect(api.claimRequest(drPatel, aminaUnassignedId)).rejects.toMatchObject({
      status: 409,
      code: 'REQUEST_LOCKED',
    });

    // Missing denial reason on denied CPT #2 rejected
    await expect(
      api.submitDecision(nurseSarah, aminaUnassignedId, {
        decisions: [
          { procedureId: claimed.procedures[0].id, status: 'APPROVED' },
          { procedureId: claimed.procedures[1].id, status: 'DENIED', denialReason: '   ' },
        ],
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });

    // Valid partial approval succeeds atomically
    const decided = await api.submitDecision(nurseSarah, aminaUnassignedId, {
      decisions: [
        { procedureId: claimed.procedures[0].id, status: 'APPROVED' },
        {
          procedureId: claimed.procedures[1].id,
          status: 'DENIED',
          denialReason: 'Conservative therapy milestone not yet documented.',
        },
      ],
    });

    expect(decided.status).toBe('PARTIALLY_APPROVED');
    expect(decided.auditLog.map((e) => e.eventType)).toEqual([
      'SUBMITTED',
      'CLAIMED',
      'DECIDED',
    ]);

    // Subsequent decision attempt fails as immutable
    await expect(
      api.submitDecision(nurseSarah, aminaUnassignedId, {
        decisions: [
          { procedureId: claimed.procedures[0].id, status: 'APPROVED' },
          { procedureId: claimed.procedures[1].id, status: 'APPROVED' },
        ],
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'REQUEST_IMMUTABLE',
    });
  });

  it('enforces treating-physician conflict during Ops Admin reassignment and logs REASSIGNED audit event', async () => {
    const aminaUnassignedId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
    await api.claimRequest(nurseSarah, aminaUnassignedId);

    // Reassigning Patient Amina to Dr. Omondi must fail with 403 Conflict
    await expect(
      api.reassignRequest(opsAdmin, aminaUnassignedId, drOmondi.id),
    ).rejects.toMatchObject({
      status: 403,
      code: 'CONFLICT_OF_INTEREST',
    });

    // Reassigning to Dr. Patel succeeds and logs contextual metadata
    const reassigned = await api.reassignRequest(opsAdmin, aminaUnassignedId, drPatel.id);
    expect(reassigned.assignedReviewerId).toBe(drPatel.id);
    const lastEvent = reassigned.auditLog[reassigned.auditLog.length - 1];
    expect(lastEvent.eventType).toBe('REASSIGNED');
    expect(lastEvent.metadata).toContain('Nurse Reviewer Sarah');
    expect(lastEvent.metadata).toContain('Dr. Patel');
  });

  it('strictly redacts clinicalNote, denialReason, reviewer names, and auditLog in MemberRequestDTO', async () => {
    const memberDtos = await api.getMemberRequests(patientAmina);
    expect(memberDtos.length).toBeGreaterThan(0);

    for (const dto of memberDtos) {
      const raw = dto as unknown as Record<string, unknown>;
      expect('clinicalNote' in raw).toBe(false);
      expect('assignedReviewerId' in raw).toBe(false);
      expect('assignedReviewerName' in raw).toBe(false);
      expect('auditLog' in raw).toBe(false);

      for (const proc of dto.procedures) {
        const rawProc = proc as unknown as Record<string, unknown>;
        expect('denialReason' in rawProc).toBe(false);
      }
    }
  });

  it('persists mutations to localStorage and restores seed state on resetDemoData()', async () => {
    const aminaUnassignedId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
    await api.claimRequest(nurseSarah, aminaUnassignedId);

    const storedAfterClaim = window.localStorage.getItem(REQUESTS_STORAGE_KEY);
    expect(storedAfterClaim).toContain('"status":"CLAIMED"');

    await api.resetDemoData();
    const recordAfterReset = await api.getAdminRequestById(opsAdmin, aminaUnassignedId);
    expect(recordAfterReset.status).toBe('UNASSIGNED');
    expect(recordAfterReset.auditLog).toHaveLength(1);
  });

  it('prevents Provider Office from accessing requests belonging to another clinic', async () => {
    const mauiRequestId = 'b42e1890-3f11-48a2-8c63-19d74b0c5e21';
    try {
      await api.getProviderRequestById(kamauClinic, mauiRequestId);
      expect.fail('Expected 403 error');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(403);
    }
  });
});
