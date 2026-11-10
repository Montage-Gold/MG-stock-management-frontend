import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { AuthService } from '../../core/services/auth.service';
import {
  ImportReport,
  PageResponse,
  Product,
  ProductFilters,
  ProductRequest,
} from '../../core/models/product.models';
import { Category } from '../../core/models/category.models';
import { StorageLocation } from '../../core/models/reference-data.models';
import { PagedListComponent } from '../../core/components/paged-list/paged-list';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';

type AlertFilter = '' | 'true' | 'false';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, PagedListComponent, ReactiveFormsModule, RouterLink],
  selector: 'app-products',
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
})
export class ProductsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly referenceData = inject(ReferenceDataService);
  readonly auth = inject(AuthService);
  private readonly fb = new FormBuilder();

  readonly products = signal<Product[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly locations = signal<StorageLocation[]>([]);
  readonly totalElements = signal(0);
  readonly page = signal(0);
  readonly size = signal(20);
  readonly totalPages = signal(0);
  readonly loading = signal(false);

  // Filtres (CDC 3.2 : recherche, catégorie, lieu de stockage, produits en alerte)
  readonly search = signal('');
  readonly filterCategoryId = signal<number | null>(null);
  readonly filterLocationId = signal<number | null>(null);
  readonly filterAlert = signal<AlertFilter>('');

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
    this.load();
    this.categoryService.findAllList().subscribe((categories) => this.categories.set(categories));
    this.referenceData.locations().subscribe((locations) => this.locations.set(locations));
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

  load(): void {
    this.loading.set(true);
    this.productService
      .findAll(this.filters(), this.page(), this.size())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response: PageResponse<Product>) => {
          this.products.set(response.content);
          this.totalElements.set(response.totalElements);
          this.totalPages.set(response.totalPages);
        },
        error: () => this.errorMessage.set('Impossible de charger les produits.'),
      });
  }

  private reload(): void {
    this.page.set(0);
    this.load();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.reload();
  }

  onCategoryFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterCategoryId.set(value ? Number(value) : null);
    this.reload();
  }

  onLocationFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filterLocationId.set(value ? Number(value) : null);
    this.reload();
  }

  onAlertFilter(event: Event): void {
    this.filterAlert.set((event.target as HTMLSelectElement).value as AlertFilter);
    this.reload();
  }

  goToPage(newPage: number): void {
    if (newPage < 0 || newPage >= this.totalPages()) return;
    this.page.set(newPage);
    this.load();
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
        this.load();
      },
      error: (err) => {
        this.errorMessage.set(apiErrorMessage(err, "Erreur lors de l'enregistrement."));
      },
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
          this.load();
        },
        error: (err) => this.errorMessage.set(apiErrorMessage(err, "Erreur lors de l'import.")),
      });
  }

  downloadTemplate(): void {
    this.productService.exportTemplate().subscribe({
      next: (blob) => downloadBlob(blob, 'modele_produits.xlsx'),
      error: (err) =>
        this.errorMessage.set(apiErrorMessage(err, 'Erreur lors du téléchargement du modèle.')),
    });
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.productService
      .exportExcel(this.filters())
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) =>
          downloadBlob(blob, `produits_${new Date().toISOString().slice(0, 10)}.xlsx`),
        error: (err) => this.errorMessage.set(apiErrorMessage(err, "Erreur lors de l'export.")),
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
          this.load();
        },
        error: (err) => {
          this.errorMessage.set(apiErrorMessage(err, 'Erreur lors de la suppression.'));
          this.deleteInProgress.set(null);
        },
      });
  }
}
