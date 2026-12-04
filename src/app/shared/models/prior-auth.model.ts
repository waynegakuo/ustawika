import { RoleKey } from './role.model';

export type RequestStatus =
  | 'UNASSIGNED'
  | 'CLAIMED'
  | 'APPROVED'
  | 'DENIED'
  | 'PARTIALLY_APPROVED';

export type ProcedureDecisionStatus = 'PENDING' | 'APPROVED' | 'DENIED';

export type AuditEventType = 'SUBMITTED' | 'CLAIMED' | 'REASSIGNED' | 'DECIDED';

export interface ProcedureLineItem {
  id: string;
  code: string; // CPT or HCPCS code
  requestedUnits: number;
  status: ProcedureDecisionStatus;
  denialReason?: string;
}

export interface AuditEvent {
  id: string;
  eventType: AuditEventType;
  actorId: string;
  actorName: string;
  actorRole: RoleKey;
  timestamp: string; // ISO-8601
  metadata: string;
}

export interface PriorAuthRequest {
  id: string; // Opaque UUID v4
  requestNumber: string; // Human-readable reference e.g. PA-2026-1001
  clinicId: string;
  clinicName: string;
  clinicTimezone: string;
  patientId: string;
  patientName: string;
  primaryDiagnosisCode: string; // ICD-10
  plannedDateOfService: string; // YYYY-MM-DD
  clinicalNote?: string;
  procedures: ProcedureLineItem[];
  status: RequestStatus;
  assignedReviewerId?: string;
  assignedReviewerName?: string;
  submittedAt: string; // ISO-8601
  decidedAt?: string; // ISO-8601
  auditLog: AuditEvent[];
}

/**
 * Strictly redacted Member DTO constructed at the data-projection layer.
 * Intentionally omits clinicalNote, denialReason, assignedReviewer*, and auditLog.
 */
export interface MemberProcedureDTO {
  readonly id: string;
  readonly code: string;
  readonly requestedUnits: number;
  readonly status: ProcedureDecisionStatus;
}

export interface MemberRequestDTO {
  readonly id: string;
  readonly requestNumber: string;
  readonly clinicName: string;
  readonly plannedDateOfService: string;
  readonly status: RequestStatus;
  readonly submittedAt: string;
  readonly procedures: readonly MemberProcedureDTO[];
}

export interface CreatePriorAuthPayload {
  patientId: string;
  primaryDiagnosisCode: string;
  plannedDateOfService: string;
  clinicalNote?: string;
  procedures: Array<{
    code: string;
    requestedUnits: number;
  }>;
  highUnitAcknowledged?: boolean;
}

export interface ProcedureDecisionInput {
  procedureId: string;
  status: 'APPROVED' | 'DENIED';
  denialReason?: string;
}

export interface SubmitDecisionPayload {
  decisions: ProcedureDecisionInput[];
}
