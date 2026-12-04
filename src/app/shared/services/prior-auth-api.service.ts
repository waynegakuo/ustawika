import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { roleHasCapability } from '../../core/config/role-registry';
import {
  createSeedRequests,
  SEED_CLINICS,
  SEED_PATIENTS,
  SEED_PERSONAS,
} from '../../core/seed/demo-seed.data';
import {
  ApiError,
  Clinic,
  CreatePriorAuthPayload,
  MemberRequestDTO,
  Patient,
  Persona,
  PriorAuthRequest,
  ProcedureLineItem,
  ReviewerWorkloadSummary,
  SubmitDecisionPayload,
} from '../models';
import {
  deriveRequestDecisionStatus,
  generateUuid,
  hasTreatingPhysicianConflict,
  toMemberRequestDTO,
  validateDecisionSubmission,
  validatePriorAuthSubmission,
} from '../utils';
import { StorageService } from './storage.service';

export const REQUESTS_STORAGE_KEY = 'ustawika_pa_requests_v1';

export const SIMULATED_LATENCY_MS = new InjectionToken<number>('SIMULATED_LATENCY_MS', {
  providedIn: 'root',
  factory: () => 160,
});

export interface ReviewerQueueResponse {
  unassigned: PriorAuthRequest[];
  claimedByMe: PriorAuthRequest[];
  decidedByMe: PriorAuthRequest[];
}

/**
 * Simulated asynchronous Prior Authorization API backed by localStorage (FR-1.3).
 * Enforces all domain rules (scoping, timezone date bounds, coverage window,
 * >30 unit confirmation, treating-physician conflict 403, atomic immutable decisions,
 * and MemberRequestDTO projection redaction) at the service layer.
 */
@Injectable({ providedIn: 'root' })
export class PriorAuthApiService {
  private readonly storage = inject(StorageService);
  private readonly latencyMs = inject(SIMULATED_LATENCY_MS);

  /** Increments on every mutation or demo reset so active views can react cleanly. */
  readonly stateVersion = signal(0);

  private readonly clinics: readonly Clinic[] = SEED_CLINICS;
  private readonly patients: readonly Patient[] = SEED_PATIENTS;
  private readonly personas: readonly Persona[] = SEED_PERSONAS;

  getClinicById(clinicId: string | undefined): Clinic | undefined {
    return clinicId ? this.clinics.find((c) => c.id === clinicId) : undefined;
  }

  getPatientByIdSync(patientId: string): Patient | undefined {
    return this.patients.find((p) => p.id === patientId);
  }

  hasConflictForReviewer(reviewer: Persona, patientId: string): boolean {
    const patient = this.getPatientByIdSync(patientId);
    return hasTreatingPhysicianConflict(reviewer, patient);
  }

  async getClinicPatients(clinicId: string): Promise<Patient[]> {
    await this.delay();
    return this.clone(this.patients.filter((p) => p.clinicId === clinicId));
  }

  async getProviderRequests(actor: Persona): Promise<PriorAuthRequest[]> {
    await this.delay();
    this.assertProviderScope(actor);
    const records = this.readStore().filter((r) => r.clinicId === actor.clinicId);
    return this.clone(this.sortNewestFirst(records));
  }

  async getProviderRequestById(actor: Persona, requestId: string): Promise<PriorAuthRequest> {
    await this.delay();
    this.assertProviderScope(actor);
    const record = this.findRecordOrThrow(requestId);
    if (record.clinicId !== actor.clinicId) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'You do not have permission to access requests from another clinic.',
      });
    }
    return this.clone(record);
  }

  async submitPriorAuth(
    actor: Persona,
    payload: CreatePriorAuthPayload,
    now: Date = new Date(),
  ): Promise<PriorAuthRequest> {
    await this.delay();
    this.assertProviderScope(actor);

    const clinic = this.getClinicById(actor.clinicId);
    const patient = this.patients.find((p) => p.id === payload.patientId);

    const { errors, highUnitWarnings } = validatePriorAuthSubmission(payload, clinic, patient, now);
    if (errors.length > 0) {
      throw new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Submission rejected due to validation errors. Review the highlighted fields.',
        fieldErrors: errors,
      });
    }

    if (highUnitWarnings.length > 0 && !payload.highUnitAcknowledged) {
      throw new ApiError({
        status: 422,
        code: 'HIGH_UNITS_CONFIRMATION_REQUIRED',
        message: 'One or more procedures exceed 30 requested units and require explicit confirmation.',
        highUnitWarnings,
      });
    }

    const records = this.readStore();
    const submittedAt = now.toISOString();
    const requestNumber = this.generateNextRequestNumber(records);
    const normalizedProcedures: ProcedureLineItem[] = payload.procedures.map((proc) => ({
      id: generateUuid(),
      code: proc.code.trim().toUpperCase(),
      requestedUnits: proc.requestedUnits,
      status: 'PENDING',
    }));

    const codeSummary = normalizedProcedures.map((p) => p.code).join(', ');
    const newRecord: PriorAuthRequest = {
      id: generateUuid(),
      requestNumber,
      clinicId: clinic!.id,
      clinicName: clinic!.name,
      clinicTimezone: clinic!.ianaTimezone,
      patientId: patient!.id,
      patientName: patient!.fullName,
      primaryDiagnosisCode: payload.primaryDiagnosisCode.trim().toUpperCase(),
      plannedDateOfService: payload.plannedDateOfService.trim(),
      clinicalNote: payload.clinicalNote?.trim() || undefined,
      procedures: normalizedProcedures,
      status: 'UNASSIGNED',
      submittedAt,
      auditLog: [
        {
          id: generateUuid(),
          eventType: 'SUBMITTED',
          actorId: actor.id,
          actorName: actor.displayName,
          actorRole: actor.role,
          timestamp: submittedAt,
          metadata: `Submitted prior authorization request with ${normalizedProcedures.length} procedure ${normalizedProcedures.length === 1 ? 'row' : 'rows'} (${codeSummary}).`,
        },
      ],
    };

    this.writeStore([newRecord, ...records]);
    return this.clone(newRecord);
  }

  async getReviewerQueue(actor: Persona): Promise<ReviewerQueueResponse> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'canClaim')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only clinical reviewers can access the triage queue.',
      });
    }

    const records = this.sortNewestFirst(this.readStore());
    return {
      unassigned: this.clone(records.filter((r) => r.status === 'UNASSIGNED')),
      claimedByMe: this.clone(
        records.filter((r) => r.status === 'CLAIMED' && r.assignedReviewerId === actor.id),
      ),
      decidedByMe: this.clone(
        records.filter(
          (r) =>
            (r.status === 'APPROVED' ||
              r.status === 'DENIED' ||
              r.status === 'PARTIALLY_APPROVED') &&
            r.assignedReviewerId === actor.id,
        ),
      ),
    };
  }

  async getReviewerRequestById(actor: Persona, requestId: string): Promise<PriorAuthRequest> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'canClaim')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only clinical reviewers can access this request.',
      });
    }

    const record = this.findRecordOrThrow(requestId);
    const isClaimedByOther =
      record.status === 'CLAIMED' && record.assignedReviewerId !== actor.id;
    const isDecidedByOther =
      this.isFinalized(record.status) && record.assignedReviewerId !== actor.id;

    if (isClaimedByOther || isDecidedByOther) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'This request is assigned to another reviewer.',
      });
    }

    return this.clone(record);
  }

  async claimRequest(
    actor: Persona,
    requestId: string,
    now: Date = new Date(),
  ): Promise<PriorAuthRequest> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'canClaim')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only clinical reviewers can claim requests.',
      });
    }

    const records = this.readStore();
    const index = records.findIndex((r) => r.id === requestId);
    if (index === -1) {
      throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Request not found.' });
    }

    const record = records[index];
    const patient = this.getPatientByIdSync(record.patientId);
    if (hasTreatingPhysicianConflict(actor, patient)) {
      throw new ApiError({
        status: 403,
        code: 'CONFLICT_OF_INTEREST',
        message:
          'Conflict of Interest: Treating providers cannot claim or review requests for their own patients.',
      });
    }

    if (record.status !== 'UNASSIGNED') {
      throw new ApiError({
        status: 409,
        code: 'REQUEST_LOCKED',
        message: 'This request has already been claimed or finalized and cannot be claimed.',
      });
    }

    const timestamp = now.toISOString();
    const updated: PriorAuthRequest = {
      ...record,
      status: 'CLAIMED',
      assignedReviewerId: actor.id,
      assignedReviewerName: actor.displayName,
      auditLog: [
        ...record.auditLog,
        {
          id: generateUuid(),
          eventType: 'CLAIMED',
          actorId: actor.id,
          actorName: actor.displayName,
          actorRole: actor.role,
          timestamp,
          metadata: 'Claimed request from unassigned triage queue for clinical review.',
        },
      ],
    };

    const nextRecords = [...records];
    nextRecords[index] = updated;
    this.writeStore(nextRecords);
    return this.clone(updated);
  }

  async submitDecision(
    actor: Persona,
    requestId: string,
    payload: SubmitDecisionPayload,
    now: Date = new Date(),
  ): Promise<PriorAuthRequest> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'canDecide')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only clinical reviewers can submit clinical decisions.',
      });
    }

    const records = this.readStore();
    const index = records.findIndex((r) => r.id === requestId);
    if (index === -1) {
      throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Request not found.' });
    }

    const record = records[index];
    const patient = this.getPatientByIdSync(record.patientId);
    if (hasTreatingPhysicianConflict(actor, patient)) {
      throw new ApiError({
        status: 403,
        code: 'CONFLICT_OF_INTEREST',
        message:
          'Conflict of Interest: Treating providers cannot issue decisions for their own patients.',
      });
    }

    if (this.isFinalized(record.status)) {
      throw new ApiError({
        status: 409,
        code: 'REQUEST_IMMUTABLE',
        message: 'This request has already been decided and is immutable.',
      });
    }

    if (record.status !== 'CLAIMED' || record.assignedReviewerId !== actor.id) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'You must claim this request before submitting a clinical decision.',
      });
    }

    const validationErrors = validateDecisionSubmission(record, payload);
    if (validationErrors.length > 0) {
      throw new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Every procedure requires an outcome, and every denied row requires a reason.',
        fieldErrors: validationErrors,
      });
    }

    const decisionByProcId = new Map(payload.decisions.map((d) => [d.procedureId, d]));
    const finalizedProcedures: ProcedureLineItem[] = record.procedures.map((proc) => {
      const decision = decisionByProcId.get(proc.id)!;
      return {
        ...proc,
        status: decision.status,
        denialReason: decision.status === 'DENIED' ? decision.denialReason!.trim() : undefined,
      };
    });

    const overallStatus = deriveRequestDecisionStatus(payload.decisions);
    const approvedCount = finalizedProcedures.filter((p) => p.status === 'APPROVED').length;
    const deniedCount = finalizedProcedures.filter((p) => p.status === 'DENIED').length;
    const timestamp = now.toISOString();

    const updated: PriorAuthRequest = {
      ...record,
      procedures: finalizedProcedures,
      status: overallStatus,
      decidedAt: timestamp,
      auditLog: [
        ...record.auditLog,
        {
          id: generateUuid(),
          eventType: 'DECIDED',
          actorId: actor.id,
          actorName: actor.displayName,
          actorRole: actor.role,
          timestamp,
          metadata: `Finalized decision as ${overallStatus} (${approvedCount} approved, ${deniedCount} denied).`,
        },
      ],
    };

    const nextRecords = [...records];
    nextRecords[index] = updated;
    this.writeStore(nextRecords);
    return this.clone(updated);
  }

  /**
   * Member Portal query (FR-4.1 & FR-4.2).
   * Projects records through toMemberRequestDTO at the data-projection layer
   * so clinicalNote, denialReason, reviewer names, and auditLog never reach Member components.
   */
  async getMemberRequests(actor: Persona): Promise<MemberRequestDTO[]> {
    await this.delay();
    if (actor.role !== 'MEMBER' || !actor.memberId) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Member identity is required to view personal authorizations.',
      });
    }

    const records = this.sortNewestFirst(
      this.readStore().filter((r) => r.patientId === actor.memberId),
    );
    return records.map((record) => toMemberRequestDTO(record));
  }

  async getAllRequests(actor: Persona): Promise<PriorAuthRequest[]> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'globalReadScope')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Global read access is restricted to Operations Admin or Auditor roles.',
      });
    }
    return this.clone(this.sortNewestFirst(this.readStore()));
  }

  async getAdminRequestById(actor: Persona, requestId: string): Promise<PriorAuthRequest> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'globalReadScope')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Global read access is restricted to Operations Admin or Auditor roles.',
      });
    }
    return this.clone(this.findRecordOrThrow(requestId));
  }

  async getReviewerWorkloads(actor: Persona): Promise<ReviewerWorkloadSummary[]> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'globalReadScope')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Global workload metrics require administrative access.',
      });
    }

    const records = this.readStore();
    const reviewers = this.personas.filter((p) => p.role === 'REVIEWER');

    return reviewers.map((rev) => ({
      reviewerId: rev.id,
      reviewerName: rev.displayName,
      physicianId: rev.physicianId,
      claimedCount: records.filter(
        (r) => r.status === 'CLAIMED' && r.assignedReviewerId === rev.id,
      ).length,
      decidedCount: records.filter(
        (r) => this.isFinalized(r.status) && r.assignedReviewerId === rev.id,
      ).length,
    }));
  }

  async reassignRequest(
    actor: Persona,
    requestId: string,
    targetReviewerId: string,
    now: Date = new Date(),
  ): Promise<PriorAuthRequest> {
    await this.delay();
    if (!roleHasCapability(actor.role, 'canReassign')) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only Operations Admins can reassign claimed requests.',
      });
    }

    const records = this.readStore();
    const index = records.findIndex((r) => r.id === requestId);
    if (index === -1) {
      throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Request not found.' });
    }

    const record = records[index];
    if (record.status !== 'CLAIMED') {
      throw new ApiError({
        status: 409,
        code: 'REQUEST_IMMUTABLE',
        message: 'Only active CLAIMED requests can be reassigned.',
      });
    }

    const targetReviewer = this.personas.find(
      (p) => p.id === targetReviewerId && p.role === 'REVIEWER',
    );
    if (!targetReviewer) {
      throw new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Target reviewer is invalid.',
      });
    }

    if (record.assignedReviewerId === targetReviewer.id) {
      throw new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: `Request is already assigned to ${targetReviewer.displayName}.`,
      });
    }

    const patient = this.getPatientByIdSync(record.patientId);
    if (hasTreatingPhysicianConflict(targetReviewer, patient)) {
      throw new ApiError({
        status: 403,
        code: 'CONFLICT_OF_INTEREST',
        message: `${targetReviewer.displayName} is a treating physician for this patient and cannot be assigned.`,
      });
    }

    const previousName = record.assignedReviewerName ?? 'Unassigned';
    const timestamp = now.toISOString();
    const updated: PriorAuthRequest = {
      ...record,
      assignedReviewerId: targetReviewer.id,
      assignedReviewerName: targetReviewer.displayName,
      auditLog: [
        ...record.auditLog,
        {
          id: generateUuid(),
          eventType: 'REASSIGNED',
          actorId: actor.id,
          actorName: actor.displayName,
          actorRole: actor.role,
          timestamp,
          metadata: `Reassigned from ${previousName} to ${targetReviewer.displayName}.`,
        },
      ],
    };

    const nextRecords = [...records];
    nextRecords[index] = updated;
    this.writeStore(nextRecords);
    return this.clone(updated);
  }

  async resetDemoData(): Promise<void> {
    await this.delay();
    this.writeStore(createSeedRequests());
  }

  private assertProviderScope(actor: Persona): void {
    if (!roleHasCapability(actor.role, 'canSubmit') || !actor.clinicId) {
      throw new ApiError({
        status: 403,
        code: 'UNAUTHORIZED_SCOPE',
        message: 'Only Provider Office users linked to a clinic can perform this action.',
      });
    }
  }

  private findRecordOrThrow(requestId: string): PriorAuthRequest {
    const record = this.readStore().find((r) => r.id === requestId);
    if (!record) {
      throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Authorization request not found.' });
    }
    return record;
  }

  private isFinalized(status: PriorAuthRequest['status']): boolean {
    return status === 'APPROVED' || status === 'DENIED' || status === 'PARTIALLY_APPROVED';
  }

  private readStore(): PriorAuthRequest[] {
    const stored = this.storage.getItem<PriorAuthRequest[]>(REQUESTS_STORAGE_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    const seeded = createSeedRequests();
    this.storage.setItem(REQUESTS_STORAGE_KEY, seeded);
    return seeded;
  }

  private writeStore(records: PriorAuthRequest[]): void {
    this.storage.setItem(REQUESTS_STORAGE_KEY, records);
    this.stateVersion.update((v) => v + 1);
  }

  private sortNewestFirst(records: PriorAuthRequest[]): PriorAuthRequest[] {
    return [...records].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  private generateNextRequestNumber(records: PriorAuthRequest[]): string {
    const maxNum = records.reduce((max, rec) => {
      const suffix = Number(rec.requestNumber.split('-').pop() ?? 0);
      return Number.isFinite(suffix) && suffix > max ? suffix : max;
    }, 1043);
    return `PA-2026-${maxNum + 1}`;
  }

  private clone<T>(value: T): T {
    return structuredClone(value);
  }

  private delay(): Promise<void> {
    if (this.latencyMs <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => setTimeout(resolve, this.latencyMs));
  }
}
