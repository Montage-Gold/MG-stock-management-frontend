import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, debounceTime, finalize } from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { AuthService } from '../../core/services/auth.service';
import {
  ImportReport,
  Product,
  ProductFilters,
  ProductRequest,
} from '../../core/models/product.models';
import { Category } from '../../core/models/category.models';
import { StorageLocation } from '../../core/models/reference-data.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

type AlertFilter = '' | 'true' | 'false';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, ReactiveFormsModule, RouterLink, ...I18N_PIPES],
  selector: 'app-products',
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
})
export class ProductsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly referenceData = inject(ReferenceDataService);
  private readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = new FormBuilder();

  // F6 : la recherche est temporisée (250 ms) pour ne pas lancer une requête à chaque frappe.
  private readonly search$ = new Subject<string>();

  readonly categories = signal<Category[]>([]);
  readonly locations = signal<StorageLocation[]>([]);

  // Filtres (CDC 3.2 : recherche, catégorie, lieu de stockage, produits en alerte)
  readonly search = signal('');
  readonly filterCategoryId = signal<number | null>(null);
  readonly filterLocationId = signal<number | null>(null);
  readonly filterAlert = signal<AlertFilter>('');

  readonly list = new PagedLoader<Product>(
    (page, size) => this.productService.findAll(this.filters(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('products.loadError'))),
  );

  readonly modalOpen = signal(false);
  readonly productInEdit = signal<Product | null>(null);
  readonly referencePreview = signal<string | null>(null);
  readonly deleteInProgress = signal<Product | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly importReport = signal<ImportReport | null>(null);
  readonly importing = signal(false);
  readonly exporting = signal(false);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  readonly canDelete = computed(() => this.auth.isAdmin());

  readonly form = this.fb.nonNullable.group({
    categoryId: [null as number | null, [Validators.required]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(255)]],
    minThreshold: [5, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.list.reset();
    // F7 : signaler l'échec de chargement des listes déroulantes (filtres catégorie / lieu).
    this.categoryService.findAllList().subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => this.errorMessage.set(this.i18n.t('errors.referenceData')),
    });
    this.referenceData.locations().subscribe({
      next: (locations) => this.locations.set(locations),
      error: () => this.errorMessage.set(this.i18n.t('errors.referenceData')),
    });
    // F6 : recherche temporisée.
    this.search$.pipe(debounceTime(250), takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.search.set(value);
      this.list.reset();
    });
  }

  private filters(): ProductFilters {
    const alert = this.filterAlert();
    return {
      search: this.search(),
      categoryId: this.filterCategoryId(),
      storageLocationId: this.filterLocationId(),
      inAlert: alert === '' ? null : alert === 'true',
    };
  }

  onSearch(event: Event): void {
    this.search$.next((event.target as HTMLInputElement).value);
  }

  onCategoryFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterCategoryId.set(value ? Number(value) : null);
    this.list.reset();
  }

  onLocationFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterLocationId.set(value ? Number(value) : null);
    this.list.reset();
  }

  onAlertFilter(event: Event): void {
    this.filterAlert.set((event.target as HTMLSelectElement).value as AlertFilter);
    this.list.reset();
  }

  openCreate(): void {
    this.productInEdit.set(null);
    this.referencePreview.set(null);
    this.errorMessage.set(null);
    this.form.reset({ categoryId: null, name: '', description: '', minThreshold: 5 });
    this.modalOpen.set(true);
  }

  openEdit(product: Product): void {
    this.productInEdit.set(product);
    this.referencePreview.set(null);
    this.errorMessage.set(null);
    this.form.reset({
      categoryId: product.categoryId,
      name: product.name,
      description: product.description ?? '',
      minThreshold: product.minThreshold,
    });
    this.modalOpen.set(true);
  }

  /** Aperçu de la référence : à la création, ou si la catégorie change en modification. */
  onCategoryChange(): void {
    const categoryId = this.form.controls.categoryId.value;
    const editing = this.productInEdit();
    if (!categoryId || (editing && editing.categoryId === Number(categoryId))) {
      this.referencePreview.set(null);
      return;
    }
    this.productService.nextReference(Number(categoryId)).subscribe({
      next: ({ reference }) => this.referencePreview.set(reference),
      error: () => this.referencePreview.set(null),
    });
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
    const request: ProductRequest = {
      name: value.name,
      description: value.description || undefined,
      categoryId: Number(value.categoryId),
      minThreshold: value.minThreshold,
    };

    const call = this.productInEdit()
      ? this.productService.update(this.productInEdit()!.id, request)
      : this.productService.create(request);

    this.saving.set(true);
    call.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.closeModal();
        this.list.reset();
      },
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.save'))),
    });
  }

  confirmDelete(product: Product): void {
    this.deleteInProgress.set(product);
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.importing.set(true);
    this.importReport.set(null);
    this.errorMessage.set(null);

    this.productService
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
    this.productService.exportTemplate().subscribe({
      next: (blob) => downloadBlob(blob, this.i18n.t('products.templateFile')),
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.template'))),
    });
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.productService
      .exportExcel(this.filters())
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) =>
          downloadBlob(
            blob,
            this.i18n.t('products.exportFile', { date: new Date().toISOString().slice(0, 10) }),
          ),
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.export'))),
      });
  }

  delete(): void {
    const product = this.deleteInProgress();
    if (!product || this.deleting()) return;

    this.deleting.set(true);
    this.productService
      .delete(product.id)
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
}
