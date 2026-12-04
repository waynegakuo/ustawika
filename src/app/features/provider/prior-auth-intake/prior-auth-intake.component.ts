import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ApiError,
  CreatePriorAuthPayload,
  FieldValidationError,
  HighUnitWarningItem,
  Patient,
} from '../../../shared/models';
import { DisplayDatePipe } from '../../../shared/pipes';
import { PersonaService, PriorAuthApiService } from '../../../shared/services';
import {
  AlertBannerComponent,
  ConfirmDialogComponent,
  PageHeaderComponent,
  StatusBadgeComponent,
} from '../../../shared/ui';
import {
  addCalendarDays,
  getTodayInTimezone,
  MAX_ADVANCE_DAYS,
  SOFT_UNIT_THRESHOLD,
  validatePriorAuthSubmission,
} from '../../../shared/utils';

type ProcedureRowForm = FormGroup<{
  code: FormControl<string>;
  requestedUnits: FormControl<number | null>;
}>;

@Component({
  selector: 'app-prior-auth-intake',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    AlertBannerComponent,
    ConfirmDialogComponent,
    StatusBadgeComponent,
    DisplayDatePipe,
  ],
  templateUrl: './prior-auth-intake.component.html',
  styleUrl: './prior-auth-intake.component.scss',
})
export class PriorAuthIntakeComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly personaService = inject(PersonaService);
  private readonly api = inject(PriorAuthApiService);

  protected readonly softUnitThreshold = SOFT_UNIT_THRESHOLD;
  protected readonly activeClinic = this.personaService.activeClinic;
  protected readonly patients = signal<Patient[]>([]);
  protected readonly loadingPatients = signal(true);
  protected readonly submitting = signal(false);

  protected readonly fieldErrors = signal<readonly FieldValidationError[]>([]);
  protected readonly bannerError = signal<string | null>(null);
  protected readonly highUnitDialogOpen = signal(false);
  protected readonly pendingHighUnitWarnings = signal<readonly HighUnitWarningItem[]>([]);

  protected readonly selectedPatientId = signal('');

  protected readonly form = this.fb.group({
    patientId: this.fb.nonNullable.control(''),
    primaryDiagnosisCode: this.fb.nonNullable.control(''),
    plannedDateOfService: this.fb.nonNullable.control(''),
    clinicalNote: this.fb.nonNullable.control(''),
    procedures: this.fb.array<ProcedureRowForm>([this.createProcedureRow()]),
  });

  protected readonly selectedPatient = computed(() =>
    this.patients().find((p) => p.id === this.selectedPatientId()),
  );

  protected readonly clinicDateBounds = computed(() => {
    const clinic = this.activeClinic();
    if (!clinic) {
      return null;
    }
    const today = getTodayInTimezone(clinic.ianaTimezone);
    return {
      today,
      maxDate: addCalendarDays(today, MAX_ADVANCE_DAYS),
    };
  });

  get proceduresArray(): FormArray<ProcedureRowForm> {
    return this.form.controls.procedures;
  }

  constructor() {
    this.form.controls.patientId.valueChanges.subscribe((id) => {
      this.selectedPatientId.set(id);
    });

    effect(() => {
      const clinic = this.activeClinic();
      this.api.stateVersion();
      if (clinic) {
        void this.loadClinicPatients(clinic.id);
      }
    });
  }

  protected addProcedureRow(): void {
    this.proceduresArray.push(this.createProcedureRow());
  }

  protected removeProcedureRow(index: number): void {
    if (this.proceduresArray.length <= 1) {
      return;
    }
    this.proceduresArray.removeAt(index);
    this.clearErrors();
  }

  protected isRowHighUnits(index: number): boolean {
    const units = this.proceduresArray.at(index)?.controls.requestedUnits.value;
    return typeof units === 'number' && Number.isInteger(units) && units > SOFT_UNIT_THRESHOLD;
  }

  protected getFieldError(field: FieldValidationError['field']): FieldValidationError | undefined {
    return this.fieldErrors().find((e) => e.field === field && e.procedureIndex === undefined);
  }

  protected getProcedureError(
    index: number,
    field: 'code' | 'requestedUnits',
  ): FieldValidationError | undefined {
    return this.fieldErrors().find((e) => e.field === field && e.procedureIndex === index);
  }

  protected async onSubmit(): Promise<void> {
    this.clearErrors();
    const payload = this.buildPayload(false);
    const { errors, highUnitWarnings } = validatePriorAuthSubmission(
      payload,
      this.activeClinic(),
      this.selectedPatient(),
    );

    if (errors.length > 0) {
      this.fieldErrors.set(errors);
      this.bannerError.set(
        `Submission blocked: ${errors.length} ${errors.length === 1 ? 'issue needs' : 'issues need'} attention before sending.`,
      );
      return;
    }

    if (highUnitWarnings.length > 0) {
      this.pendingHighUnitWarnings.set(highUnitWarnings);
      this.highUnitDialogOpen.set(true);
      return;
    }

    await this.dispatchSubmission(payload);
  }

  protected async confirmHighUnitsAndSubmit(): Promise<void> {
    this.highUnitDialogOpen.set(false);
    const payload = this.buildPayload(true);
    await this.dispatchSubmission(payload);
  }

  protected cancelHighUnitDialog(): void {
    this.highUnitDialogOpen.set(false);
  }

  private async dispatchSubmission(payload: CreatePriorAuthPayload): Promise<void> {
    this.submitting.set(true);
    try {
      const created = await this.api.submitPriorAuth(this.personaService.activePersona(), payload);
      await this.router.navigate(['/provider/requests', created.id]);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'HIGH_UNITS_CONFIRMATION_REQUIRED') {
          this.pendingHighUnitWarnings.set(err.highUnitWarnings);
          this.highUnitDialogOpen.set(true);
          return;
        }
        this.fieldErrors.set(err.fieldErrors);
        this.bannerError.set(err.message);
      } else {
        this.bannerError.set('An unexpected error occurred while submitting the authorization.');
      }
    } finally {
      this.submitting.set(false);
    }
  }

  private buildPayload(highUnitAcknowledged: boolean): CreatePriorAuthPayload {
    const raw = this.form.getRawValue();
    return {
      patientId: raw.patientId,
      primaryDiagnosisCode: raw.primaryDiagnosisCode,
      plannedDateOfService: raw.plannedDateOfService,
      clinicalNote: raw.clinicalNote,
      procedures: raw.procedures.map((row) => ({
        code: row.code,
        requestedUnits: row.requestedUnits === null ? Number.NaN : Number(row.requestedUnits),
      })),
      highUnitAcknowledged,
    };
  }

  private createProcedureRow(): ProcedureRowForm {
    return this.fb.group({
      code: this.fb.nonNullable.control(''),
      requestedUnits: new FormControl<number | null>(1),
    });
  }

  private clearErrors(): void {
    this.fieldErrors.set([]);
    this.bannerError.set(null);
  }

  private async loadClinicPatients(clinicId: string): Promise<void> {
    this.loadingPatients.set(true);
    this.form.controls.patientId.setValue('');
    this.selectedPatientId.set('');
    this.clearErrors();
    try {
      const list = await this.api.getClinicPatients(clinicId);
      this.patients.set(list);
    } finally {
      this.loadingPatients.set(false);
    }
  }
}
