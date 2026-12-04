import { MemberProcedureDTO, MemberRequestDTO, PriorAuthRequest } from '../models';

/**
 * Data-projection layer mapper for the Member (Patient) role (FR-4.2).
 * Explicitly builds a clean DTO containing ONLY member-safe fields.
 * Never copies clinicalNote, denialReason, assignedReviewerId, assignedReviewerName, or auditLog.
 */
export function toMemberRequestDTO(request: PriorAuthRequest): MemberRequestDTO {
  const procedures: MemberProcedureDTO[] = request.procedures.map((proc) => ({
    id: proc.id,
    code: proc.code,
    requestedUnits: proc.requestedUnits,
    status: proc.status,
  }));

  return {
    id: request.id,
    requestNumber: request.requestNumber,
    clinicName: request.clinicName,
    plannedDateOfService: request.plannedDateOfService,
    status: request.status,
    submittedAt: request.submittedAt,
    procedures,
  };
}
