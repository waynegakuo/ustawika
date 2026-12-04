export interface Clinic {
  id: string;
  name: string;
  locationLabel: string;
  ianaTimezone: string;
  timezoneAbbrev: string;
}

export interface Patient {
  id: string;
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  memberNumber: string;
  clinicId: string;
  planName: string;
  coverageStart: string; // YYYY-MM-DD
  coverageEnd: string; // YYYY-MM-DD
  /** Physician IDs who clinically treat this patient (triggers Conflict of Interest in Reviewer role) */
  treatingPhysicianIds: readonly string[];
}
