import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PersonaService, SIMULATED_LATENCY_MS } from '../../../shared/services';
import { ReviewerRequestDetailComponent } from './reviewer-request-detail.component';

describe('ReviewerRequestDetailComponent (Partial Approval Edge Case)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ReviewerRequestDetailComponent],
      providers: [provideRouter([]), { provide: SIMULATED_LATENCY_MS, useValue: 0 }],
    }).compileComponents();
  });

  it('keeps Submit Decision disabled when CPT #1 is Approved and CPT #2 is Denied without a reason, then enables once reason is entered', async () => {
    const personaService = TestBed.inject(PersonaService);
    personaService.setPersonaSilently('user-rev-sarah');

    const fixture = TestBed.createComponent(ReviewerRequestDetailComponent);
    // PA-2026-1042 is claimed by Nurse Sarah and has 2 CPT codes (27447, 97110)
    fixture.componentRef.setInput('id', 'b42e1890-3f11-48a2-8c63-19d74b0c5e21');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const approveButtons = host.querySelectorAll<HTMLButtonElement>('.toggle-approve');
    const denyButtons = host.querySelectorAll<HTMLButtonElement>('.toggle-deny');
    expect(approveButtons.length).toBe(2);
    expect(denyButtons.length).toBe(2);

    const getSubmitButton = () =>
      Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes('Submit Decision'),
      )!;

    expect(getSubmitButton().disabled).toBe(true);

    // Mark CPT #1 Approved and CPT #2 Denied (without entering reason)
    approveButtons[0].click();
    denyButtons[1].click();
    fixture.detectChanges();

    expect(getSubmitButton().disabled).toBe(true);

    // Enter clinical denial reason for CPT #2
    const reasonTextarea = host.querySelector<HTMLTextAreaElement>('textarea')!;
    expect(reasonTextarea).toBeTruthy();
    reasonTextarea.value = 'Exceeds evidence-based session guideline without functional reassessment.';
    reasonTextarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(getSubmitButton().disabled).toBe(false);

    // Submit atomic decision
    getSubmitButton().click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();

    expect(host.textContent).toContain('Partially Approved');
    expect(host.textContent).toContain('Finalized & Immutable');
  });
});
