import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';
import { PersonaService } from '../../shared/services';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
  });

  it('allows access when active persona matches allowed role', () => {
    const personaService = TestBed.inject(PersonaService);
    personaService.setPersonaSilently('user-rev-sarah');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(['REVIEWER'])({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('redirects safely to active persona default route when visiting unauthorized role route', () => {
    const personaService = TestBed.inject(PersonaService);
    const router = TestBed.inject(Router);
    personaService.setPersonaSilently('user-member-amina');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(['OPS_ADMIN'])({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/member/authorizations');
  });
});
