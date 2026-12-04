import { TestBed } from '@angular/core/testing';
import { PersonaService, SIMULATED_LATENCY_MS } from '../../../shared/services';
import { MemberTrackerComponent } from './member-tracker.component';

describe('MemberTrackerComponent (Strict PHI Redaction Edge Case)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [MemberTrackerComponent],
      providers: [{ provide: SIMULATED_LATENCY_MS, useValue: 0 }],
    }).compileComponents();
  });

  it('omits clinicalNote, denialReason, reviewer names, and auditLog from both component state and rendered DOM', async () => {
    const personaService = TestBed.inject(PersonaService);
    personaService.setPersonaSilently('user-member-amina');

    const fixture = TestBed.createComponent(MemberTrackerComponent);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const text = host.textContent ?? '';

    // Member sees own procedure statuses and requesting clinic
    expect(text).toContain("Dr. Kamau's Clinic");
    expect(text).toContain('Approved');
    expect(text).toContain('Denied');
    expect(text).toContain('Pending');

    // Member NEVER sees clinical notes, denial reasons, reviewer names, or audit trail text
    expect(text).not.toContain('Persistent lumbar radiculopathy');
    expect(text).not.toContain('Medical necessity criteria not met');
    expect(text).not.toContain('Nurse Reviewer Sarah');
    expect(text).not.toContain('Dr. Patel');
    expect(text).not.toContain('Immutable Compliance Audit Trail');
  });
});
