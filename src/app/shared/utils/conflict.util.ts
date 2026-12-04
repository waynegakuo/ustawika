import { Patient, Persona } from '../models';

/**
 * Returns true if the reviewer persona is a treating physician for the given patient.
 * Enforces FR-3.2 & FR-5.2 Treating-Physician Conflict Guardrail.
 */
export function hasTreatingPhysicianConflict(
  reviewer: Pick<Persona, 'id' | 'physicianId'> | undefined,
  patient: Pick<Patient, 'treatingPhysicianIds'> | undefined,
): boolean {
  if (!reviewer || !patient || patient.treatingPhysicianIds.length === 0) {
    return false;
  }

  return (
    patient.treatingPhysicianIds.includes(reviewer.id) ||
    (reviewer.physicianId !== undefined &&
      patient.treatingPhysicianIds.includes(reviewer.physicianId))
  );
}
