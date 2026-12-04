export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'CONFLICT_OF_INTEREST'
  | 'REQUEST_LOCKED'
  | 'REQUEST_IMMUTABLE'
  | 'UNAUTHORIZED_SCOPE'
  | 'NOT_FOUND'
  | 'HIGH_UNITS_CONFIRMATION_REQUIRED';

export interface FieldValidationError {
  field:
    | 'patientId'
    | 'primaryDiagnosisCode'
    | 'plannedDateOfService'
    | 'clinicalNote'
    | 'procedures'
    | 'code'
    | 'requestedUnits'
    | 'denialReason'
    | 'decision'
    | 'form';
  procedureIndex?: number;
  procedureId?: string;
  code: string;
  message: string;
  guidance: string;
}

export interface HighUnitWarningItem {
  procedureIndex: number;
  code: string;
  requestedUnits: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fieldErrors: readonly FieldValidationError[];
  readonly highUnitWarnings: readonly HighUnitWarningItem[];

  constructor(options: {
    status: number;
    code: ApiErrorCode;
    message: string;
    fieldErrors?: readonly FieldValidationError[];
    highUnitWarnings?: readonly HighUnitWarningItem[];
  }) {
    super(options.message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors ?? [];
    this.highUnitWarnings = options.highUnitWarnings ?? [];
  }
}

export interface ReviewerWorkloadSummary {
  reviewerId: string;
  reviewerName: string;
  physicianId?: string;
  claimedCount: number;
  decidedCount: number;
}
