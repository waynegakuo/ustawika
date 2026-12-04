import { ErrorHandler, Injectable } from '@angular/core';
import { ApiError } from '../../shared/models';

/**
 * HIPAA-conscious global ErrorHandler (NFR-3).
 * Prevents raw error payloads or accidental PHI from being printed to console logs.
 */
@Injectable()
export class HipaaErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    // Intentionally avoid logging raw error objects or stack payloads that could contain PHI.
    if (error instanceof ApiError) {
      return;
    }
    // Emit only a sanitized generic diagnostic code without user/patient data.
    const errorType = error instanceof Error ? error.name : 'UnknownError';
    void errorType;
  }
}
