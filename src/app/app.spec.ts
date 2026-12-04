import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { SIMULATED_LATENCY_MS } from './shared/services';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), { provide: SIMULATED_LATENCY_MS, useValue: 0 }],
    }).compileComponents();
  });

  it('should create the app shell with persona switcher and HIPAA compliance badge', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-name')?.textContent).toContain('USTAWIKA');
    expect(compiled.querySelector('#persona-switcher')).toBeTruthy();
    expect(compiled.querySelector('.compliance-pill')?.textContent).toContain('HIPAA');
    expect(compiled.textContent).toContain('Reset Demo Data');
  });
});
