import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { Permit, StorageLocation } from '../../core/models/reference-data.models';
import { ImportReport } from '../../core/models/product.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

/** Administration des lieux de stockage et des permits (ADMIN, CDC 3.8). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, ReactiveFormsModule, ...I18N_PIPES],
  selector: 'app-reference-data',
  templateUrl: './reference-data.component.html',
  styleUrl: './reference-data.component.scss',
})
export class ReferenceDataComponent implements OnInit {
  private readonly service = inject(ReferenceDataService);
  private readonly i18n = inject(I18nService);
  private readonly fb = new FormBuilder();

  readonly errorMessage = signal<string | null>(null);

  // ---- Lieux de stockage
  readonly locations = signal<StorageLocation[]>([]);
  readonly locationInEdit = signal<StorageLocation | null>(null);
  readonly locationModalOpen = signal(false);
  readonly locationForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
  });

  // ---- Permits
  readonly permitSearch = signal('');
  readonly permits = new PagedLoader<Permit>(
    (page, size) => this.service.permits(this.permitSearch(), page, size),
    (err) =>
      this.errorMessage.set(apiErrorMessage(err, this.i18n.t('referenceData.permitsLoadError'))),
  );
  readonly permitInEdit = signal<Permit | null>(null);
  readonly permitModalOpen = signal(false);
  readonly permitToDelete = signal<Permit | null>(null);
  readonly importReport = signal<ImportReport | null>(null);
  readonly importing = signal(false);
  readonly permitForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    label: ['', [Validators.maxLength(150)]],
    active: [true],
  });

  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadLocations();
    this.permits.reset();
  }

  // ================================================================ lieux

  loadLocations(): void {
    this.service.locations().subscribe({
      next: (list) => this.locations.set(list),
      error: (err) =>
        this.errorMessage.set(
          apiErrorMessage(err, this.i18n.t('referenceData.locationsLoadError')),
        ),
    });
  }

  openLocation(location: StorageLocation | null): void {
    this.locationInEdit.set(location);
    this.modalError.set(null);
    this.locationForm.reset({ name: location?.name ?? '' });
    this.locationModalOpen.set(true);
  }

  saveLocation(): void {
    if (this.locationForm.invalid || this.saving()) {
      this.locationForm.markAllAsTouched();
      return;
    }
    const request = { name: this.locationForm.getRawValue().name.trim() };
    const editing = this.locationInEdit();
    const call = editing
      ? this.service.updateLocation(editing.id, request)
      : this.service.createLocation(request);
    this.saving.set(true);
    call.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.locationModalOpen.set(false);
        this.loadLocations();
      },
      error: (err) => this.modalError.set(apiErrorMessage(err, this.i18n.t('errors.save'))),
    });
  }

  toggleLocation(location: StorageLocation): void {
    this.errorMessage.set(null);
    this.service.toggleLocation(location.id).subscribe({
      next: () => this.loadLocations(),
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.update'))),
    });
  }

  // ============================================================== permits

  onPermitSearch(event: Event): void {
    this.permitSearch.set((event.target as HTMLInputElement).value);
    this.permits.reset();
  }

  openPermit(permit: Permit | null): void {
    this.permitInEdit.set(permit);
    this.modalError.set(null);
    this.permitForm.reset({
      code: permit?.code ?? '',
      label: permit?.label ?? '',
      active: permit?.active ?? true,
    });
    this.permitModalOpen.set(true);
  }

  savePermit(): void {
    if (this.permitForm.invalid || this.saving()) {
      this.permitForm.markAllAsTouched();
      return;
    }
    const value = this.permitForm.getRawValue();
    const request = {
      code: value.code.trim(),
      label: value.label.trim() || undefined,
      active: value.active,
    };
    const editing = this.permitInEdit();
    const call = editing
      ? this.service.updatePermit(editing.id, request)
      : this.service.createPermit(request);
    this.saving.set(true);
    call.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.permitModalOpen.set(false);
        this.permits.reset();
      },
      error: (err) => this.modalError.set(apiErrorMessage(err, this.i18n.t('errors.save'))),
    });
  }

  togglePermit(permit: Permit): void {
    this.errorMessage.set(null);
    this.service.togglePermit(permit.id).subscribe({
      next: () => this.permits.reset(),
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.update'))),
    });
  }

  deletePermit(): void {
    const permit = this.permitToDelete();
    if (!permit) return;
    this.service.deletePermit(permit.id).subscribe({
      next: () => {
        this.permitToDelete.set(null);
        this.permits.reset();
      },
      error: (err) => {
        this.permitToDelete.set(null);
        this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.delete')));
      },
    });
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.importing.set(true);
    this.importReport.set(null);
    this.errorMessage.set(null);
    this.service
      .importPermits(file)
      .pipe(
        finalize(() => {
          this.importing.set(false);
          input.value = '';
        }),
      )
      .subscribe({
        next: (report) => {
          this.importReport.set(report);
          this.permits.reset();
        },
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.import'))),
      });
  }

  downloadTemplate(): void {
    this.service.permitTemplate().subscribe({
      next: (blob) => downloadBlob(blob, this.i18n.t('referenceData.templateFile')),
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.template'))),
    });
  }
}
