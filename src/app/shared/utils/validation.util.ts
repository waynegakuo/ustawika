import {
  Clinic,
  CreatePriorAuthPayload,
  FieldValidationError,
  HighUnitWarningItem,
  Patient,
  PriorAuthRequest,
  ProcedureDecisionInput,
  RequestStatus,
  SubmitDecisionPayload,
} from '../models';
import {
  formatIsoDateForDisplay,
  isDateWithinCoverage,
  MAX_ADVANCE_DAYS,
  validateDateWindowInTimezone,
} from './date-timezone.util';

export const SOFT_UNIT_THRESHOLD = 30;
export const ICD10_PATTERN = /^[A-TV-Z][0-9][0-9AB](?:\.[0-9A-TV-Z]{1,4})?$/i;
export const CPT_HCPCS_PATTERN = /^([0-9]{5}|[A-V][0-9]{4}|[0-9]{4}[A-Z])$/i;

export interface SubmissionValidationResult {
  errors: FieldValidationError[];
  highUnitWarnings: HighUnitWarningItem[];
}

export function findHighUnitWarnings(
  procedures: ReadonlyArray<{ code: string; requestedUnits: number }>,
): HighUnitWarningItem[] {
  const warnings: HighUnitWarningItem[] = [];
  procedures.forEach((proc, index) => {
    if (
      typeof proc.requestedUnits === 'number' &&
      Number.isInteger(proc.requestedUnits) &&
      proc.requestedUnits > SOFT_UNIT_THRESHOLD
    ) {
      warnings.push({
        procedureIndex: index,
        code: proc.code.trim().toUpperCase(),
        requestedUnits: proc.requestedUnits,
      });
    }
  });
  return warnings;
}

/**
 * Shared validation for prior authorization intake (used by both UI and simulated API).
 */
export function validatePriorAuthSubmission(
  payload: CreatePriorAuthPayload,
  clinic: Clinic | undefined,
  patient: Patient | undefined,
  now: Date = new Date(),
): SubmissionValidationResult {
  const errors: FieldValidationError[] = [];

  if (!clinic) {
    errors.push({
      field: 'form',
      code: 'CLINIC_MISSING',
      message: 'Active submitting clinic could not be determined.',
      guidance: 'Switch to a valid Provider Office persona and try again.',
    });
    return { errors, highUnitWarnings: [] };
  }

  if (!payload.patientId?.trim()) {
    errors.push({
      field: 'patientId',
      code: 'PATIENT_REQUIRED',
      message: 'Patient selection is required.',
      guidance: 'Choose a patient linked to your clinic before submitting.',
    });
  } else if (!patient || patient.clinicId !== clinic.id) {
    errors.push({
      field: 'patientId',
      code: 'PATIENT_OUT_OF_SCOPE',
      message: 'Selected patient is not linked to this clinic.',
      guidance: `Only patients enrolled at ${clinic.name} may be submitted from this office.`,
    });
  }

  const dxCode = payload.primaryDiagnosisCode?.trim() ?? '';
  if (!dxCode) {
    errors.push({
      field: 'primaryDiagnosisCode',
      code: 'DIAGNOSIS_REQUIRED',
      message: 'Primary ICD-10 diagnosis code is required.',
      guidance: 'Enter a valid ICD-10-CM code (for example, M54.5 or M17.11).',
    });
  } else if (!ICD10_PATTERN.test(dxCode)) {
    errors.push({
      field: 'primaryDiagnosisCode',
      code: 'DIAGNOSIS_INVALID',
      message: `Diagnosis code "${dxCode}" is not a valid ICD-10 format.`,
      guidance: 'Use standard ICD-10-CM format: 1 letter, 2 digits, optional decimal and up to 4 characters (e.g., M17.11).',
    });
  }

  const plannedDate = payload.plannedDateOfService?.trim() ?? '';
  if (!plannedDate) {
    errors.push({
      field: 'plannedDateOfService',
      code: 'SERVICE_DATE_REQUIRED',
      message: 'Planned Date of Service is required.',
      guidance: 'Select the scheduled date for the procedure.',
    });
  } else {
    const dateCheck = validateDateWindowInTimezone(plannedDate, clinic.ianaTimezone, now);
    if (!dateCheck.valid) {
      if (dateCheck.reason === 'INVALID_FORMAT') {
        errors.push({
          field: 'plannedDateOfService',
          code: 'SERVICE_DATE_INVALID',
          message: 'Planned Date of Service must be a valid calendar date.',
          guidance: 'Enter a valid date in YYYY-MM-DD format.',
        });
      } else if (dateCheck.reason === 'IN_THE_PAST') {
        errors.push({
          field: 'plannedDateOfService',
          code: 'SERVICE_DATE_PAST',
          message: `Planned Date of Service cannot be in the past (${clinic.timezoneAbbrev}).`,
          guidance: `Choose ${formatIsoDateForDisplay(dateCheck.todayInClinicTz)} or a later date in ${clinic.ianaTimezone}.`,
        });
      } else if (dateCheck.reason === 'EXCEEDS_MAX_WINDOW') {
        errors.push({
          field: 'plannedDateOfService',
          code: 'SERVICE_DATE_TOO_FAR',
          message: `Planned Date of Service cannot exceed ${MAX_ADVANCE_DAYS} days from today.`,
          guidance: `Select a date on or before ${formatIsoDateForDisplay(dateCheck.maxAllowedDate)}.`,
        });
      }
    } else if (patient && !isDateWithinCoverage(plannedDate, patient.coverageStart, patient.coverageEnd)) {
      const expiresBefore = plannedDate > patient.coverageEnd;
      errors.push({
        field: 'plannedDateOfService',
        code: 'COVERAGE_INACTIVE',
        message: expiresBefore
          ? `Patient coverage lapses prior to the Planned Date of Service (active through ${formatIsoDateForDisplay(patient.coverageEnd)}).`
          : `Patient coverage is not yet active on the Planned Date of Service (effective ${formatIsoDateForDisplay(patient.coverageStart)}).`,
        guidance: `Reschedule within the active coverage window (${formatIsoDateForDisplay(patient.coverageStart)} – ${formatIsoDateForDisplay(patient.coverageEnd)}) or verify updated plan enrollment.`,
      });
    }
  }

  if (!Array.isArray(payload.procedures) || payload.procedures.length === 0) {
    errors.push({
      field: 'procedures',
      code: 'PROCEDURES_REQUIRED',
      message: 'At least one procedure row is required.',
      guidance: 'Add a CPT or HCPCS procedure with requested units.',
    });
  } else {
    payload.procedures.forEach((proc, index) => {
      const code = proc.code?.trim() ?? '';
      if (!code) {
        errors.push({
          field: 'code',
          procedureIndex: index,
          code: 'PROCEDURE_CODE_REQUIRED',
          message: `Procedure #${index + 1}: CPT or HCPCS code is required.`,
          guidance: 'Enter a 5-character CPT or HCPCS code (e.g., 97110 or J0585).',
        });
      } else if (!CPT_HCPCS_PATTERN.test(code)) {
        errors.push({
          field: 'code',
          procedureIndex: index,
          code: 'PROCEDURE_CODE_INVALID',
          message: `Procedure #${index + 1}: "${code}" is not a valid CPT/HCPCS code.`,
          guidance: 'Use a 5-digit CPT code (e.g., 97110) or letter + 4 digits HCPCS code (e.g., E0747).',
        });
      }

      const units = proc.requestedUnits;
      if (units === null || units === undefined || Number.isNaN(units)) {
        errors.push({
          field: 'requestedUnits',
          procedureIndex: index,
          code: 'UNITS_REQUIRED',
          message: `Procedure #${index + 1}: Requested units are required.`,
          guidance: 'Enter a positive whole number of units (1 or greater).',
        });
      } else if (!Number.isInteger(units) || units <= 0) {
        errors.push({
          field: 'requestedUnits',
          procedureIndex: index,
          code: 'UNITS_NOT_POSITIVE',
          message: `Procedure #${index + 1}: Requested units must be a positive whole number (> 0).`,
          guidance: 'Correct the unit count to 1 or more whole units.',
        });
      }
    });
  }

  const highUnitWarnings = findHighUnitWarnings(payload.procedures ?? []);
  return { errors, highUnitWarnings };
}

/**
 * Validates an atomic clinical reviewer decision payload (FR-3.3 & FR-3.4).
 */
export function validateDecisionSubmission(
  request: PriorAuthRequest,
  payload: SubmitDecisionPayload,
): FieldValidationError[] {
  const errors: FieldValidationError[] = [];
  const decisionMap = new Map<string, ProcedureDecisionInput>(
    (payload.decisions ?? []).map((item) => [item.procedureId, item]),
  );

  request.procedures.forEach((proc, index) => {
    const decision = decisionMap.get(proc.id);
    if (!decision || (decision.status !== 'APPROVED' && decision.status !== 'DENIED')) {
      errors.push({
        field: 'decision',
        procedureIndex: index,
        procedureId: proc.id,
        code: 'DECISION_REQUIRED',
        message: `Procedure #${index + 1} (${proc.code}): Must be marked Approved or Denied.`,
        guidance: 'Select an Approve or Deny outcome for every procedure before submitting.',
      });
      return;
    }

    if (decision.status === 'DENIED' && !decision.denialReason?.trim()) {
      errors.push({
        field: 'denialReason',
        procedureIndex: index,
        procedureId: proc.id,
        code: 'DENIAL_REASON_REQUIRED',
        message: `Procedure #${index + 1} (${proc.code}): Clinical denial reason is mandatory when denying.`,
        guidance: 'Provide specific clinical rationale for denying this procedure.',
      });
    }
  });

  return errors;
}

/**
 * Computes overall request decision status from finalized line-item outcomes.
 */
export function deriveRequestDecisionStatus(
  decisions: ReadonlyArray<Pick<ProcedureDecisionInput, 'status'>>,
): Extract<RequestStatus, 'APPROVED' | 'DENIED' | 'PARTIALLY_APPROVED'> {
  const approvedCount = decisions.filter((d) => d.status === 'APPROVED').length;
  const deniedCount = decisions.filter((d) => d.status === 'DENIED').length;

  if (approvedCount === decisions.length) {
    return 'APPROVED';
  }
  if (deniedCount === decisions.length) {
    return 'DENIED';
  }
  return 'PARTIALLY_APPROVED';
}
