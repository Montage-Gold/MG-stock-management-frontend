import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { SupplierService } from '../../core/services/supplier.service';
import { AuthService } from '../../core/services/auth.service';
import { Supplier, SupplierRequest } from '../../core/models/supplier.models';
import { ImportReport } from '../../core/models/product.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, ReactiveFormsModule, ...I18N_PIPES],
  selector: 'app-suppliers',
  templateUrl: './suppliers.component.html',
  styleUrl: './suppliers.component.scss',
})
export class SuppliersComponent implements OnInit {
  private readonly supplierService = inject(SupplierService);
  private readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly fb = new FormBuilder();

  readonly search = signal('');

  readonly list = new PagedLoader<Supplier>(
    (page, size) => this.supplierService.findAll(this.search(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('suppliers.loadError'))),
  );

  readonly modalOpen = signal(false);
  readonly supplierInEdit = signal<Supplier | null>(null);
  readonly deleteInProgress = signal<Supplier | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly importReport = signal<ImportReport | null>(null);
  readonly importing = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  readonly canDelete = computed(() => this.auth.isAdmin());

  readonly form = this.fb.nonNullable.group({
    nif: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.maxLength(20)]],
    email: ['', [Validators.email, Validators.maxLength(100)]],
    address: ['', [Validators.maxLength(255)]],
  });

  ngOnInit(): void {
    this.list.reset();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.list.reset();
  }

  openCreate(): void {
    this.supplierInEdit.set(null);
    this.errorMessage.set(null);
    this.form.reset({ nif: '', name: '', phone: '', email: '', address: '' });
    this.modalOpen.set(true);
  }

  openEdit(supplier: Supplier): void {
    this.supplierInEdit.set(supplier);
    this.errorMessage.set(null);
    this.form.reset({
      nif: supplier.nif,
      name: supplier.name,
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.errorMessage.set(null);
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: SupplierRequest = {
      nif: value.nif,
      name: value.name,
      phone: value.phone || undefined,
      email: value.email || undefined,
      address: value.address || undefined,
    };

    const call = this.supplierInEdit()
      ? this.supplierService.update(this.supplierInEdit()!.id, request)
      : this.supplierService.create(request);

    this.saving.set(true);
    call.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.closeModal();
        this.list.reset();
      },
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.save'))),
    });
  }

  confirmDelete(supplier: Supplier): void {
    this.deleteInProgress.set(supplier);
  }

  delete(): void {
    const supplier = this.deleteInProgress();
    if (!supplier || this.deleting()) return;

    this.deleting.set(true);
    this.supplierService
      .delete(supplier.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.deleteInProgress.set(null);
          this.list.reset();
        },
        error: (err) => {
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.delete')));
          this.deleteInProgress.set(null);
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

    this.supplierService
      .importExcel(file)
      .pipe(
        finalize(() => {
          this.importing.set(false);
          input.value = '';
        }),
      )
      .subscribe({
        next: (report) => {
          this.importReport.set(report);
          this.list.reset();
        },
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.import'))),
      });
  }

  downloadTemplate(): void {
    this.supplierService.exportTemplate().subscribe({
      next: (blob) => downloadBlob(blob, this.i18n.t('suppliers.templateFile')),
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.template'))),
    });
  }
}
