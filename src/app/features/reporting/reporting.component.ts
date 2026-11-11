import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ReportService } from '../../core/services/report.service';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { ReportFilters, ReportSummary } from '../../core/models/report.models';
import { MovementType, StockMovement } from '../../core/models/movement.models';
import { ProductLite } from '../../core/models/product.models';
import { Category } from '../../core/models/category.models';
import { Permit, StorageLocation } from '../../core/models/reference-data.models';
import { PurchaseOrderLite } from '../../core/models/po.models';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

export type PeriodShortcut = 'month' | 'quarter' | 'year';
type Tab = 'movements' | 'byProduct' | 'byPermit' | 'byPurchaseOrder';

/** Date locale au format ISO yyyy-MM-dd. */
function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Bornes (incluses) du mois, du trimestre ou de l'année contenant `today`. */
export function periodRange(
  shortcut: PeriodShortcut,
  today = new Date(),
): { from: string; to: string } {
  const year = today.getFullYear();
  const month = today.getMonth();
  const startMonth =
    shortcut === 'month' ? month : shortcut === 'quarter' ? month - (month % 3) : 0;
  const months = shortcut === 'month' ? 1 : shortcut === 'quarter' ? 3 : 12;
  return {
    from: isoDate(new Date(year, startMonth, 1)),
    to: isoDate(new Date(year, startMonth + months, 0)),
  };
}

/**
 * Reporting (CDC 3.6) : rapports filtrés à partir des seuls mouvements de stock.
 * Les identifiants (références, codes de permit, lieux) ne sont jamais traduits.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, NgTemplateOutlet, RouterLink, ...I18N_PIPES],
  selector: 'app-reporting',
  templateUrl: './reporting.component.html',
  styleUrl: './reporting.component.scss',
})
export class ReportingComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly referenceData = inject(ReferenceDataService);
  private readonly purchaseOrderService = inject(PurchaseOrderService);
  private readonly i18n = inject(I18nService);

  readonly products = signal<ProductLite[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly locations = signal<StorageLocation[]>([]);
  readonly permits = signal<Permit[]>([]);
  readonly permitSearch = signal('');
  readonly purchaseOrders = signal<PurchaseOrderLite[]>([]);
  readonly poSearch = signal('');

  /** Par défaut : le mois en cours. */
  readonly filters = signal<ReportFilters>({
    ...periodRange('month'),
    permitIds: [],
    purchaseOrderIds: [],
  });
  readonly shortcut = signal<PeriodShortcut | null>('month');

  readonly summary = signal<ReportSummary | null>(null);
  readonly summaryLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly exporting = signal(false);
  readonly tab = signal<Tab>('movements');

  readonly list = new PagedLoader<StockMovement>(
    (page, size) => this.reportService.movements(this.filters(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('reporting.loadError'))),
  );

  readonly filteredPermits = computed(() => {
    const term = this.permitSearch().trim().toLowerCase();
    return this.permits().filter(
      (p) =>
        !term ||
        p.code.toLowerCase().includes(term) ||
        (p.label ?? '').toLowerCase().includes(term),
    );
  });

  readonly filteredPurchaseOrders = computed(() => {
    const term = this.poSearch().trim().toLowerCase();
    return this.purchaseOrders().filter(
      (p) =>
        !term ||
        p.number.toLowerCase().includes(term) ||
        p.supplierName.toLowerCase().includes(term),
    );
  });

  readonly selectedPoNumbers = computed(() => {
    const ids = this.filters().purchaseOrderIds ?? [];
    return this.purchaseOrders()
      .filter((p) => ids.includes(p.id))
      .map((p) => p.number);
  });

  readonly selectedPermitCodes = computed(() => {
    const ids = this.filters().permitIds ?? [];
    return this.permits()
      .filter((p) => ids.includes(p.id))
      .map((p) => p.code);
  });

  ngOnInit(): void {
    this.productService.findLite().subscribe((list) => this.products.set(list));
    this.categoryService.findAllList().subscribe((list) => this.categories.set(list));
    this.referenceData.locations().subscribe((list) => this.locations.set(list));
    this.referenceData.permitList(false).subscribe((list) => this.permits.set(list));
    this.purchaseOrderService.lite().subscribe((list) => this.purchaseOrders.set(list));
    this.refresh();
  }

  /** Recharge les totaux, les synthèses et la liste des mouvements. */
  refresh(): void {
    this.errorMessage.set(null);
    this.summaryLoading.set(true);
    this.reportService
      .summary(this.filters())
      .pipe(finalize(() => this.summaryLoading.set(false)))
      .subscribe({
        next: (summary) => this.summary.set(summary),
        error: (err) => {
          this.summary.set(null);
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('reporting.loadError')));
        },
      });
    this.list.reset();
  }

  applyShortcut(shortcut: PeriodShortcut): void {
    this.shortcut.set(shortcut);
    this.filters.update((f) => ({ ...f, ...periodRange(shortcut) }));
    this.refresh();
  }

  setDate(key: 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement).value || null;
    this.shortcut.set(null);
    this.filters.update((f) => ({ ...f, [key]: value }));
    this.refresh();
  }

  setFilter(key: 'productId' | 'categoryId' | 'storageLocationId', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filters.update((f) => ({ ...f, [key]: value ? Number(value) : null }));
    this.refresh();
  }

  setType(type: MovementType | null): void {
    this.filters.update((f) => ({ ...f, type }));
    this.refresh();
  }

  togglePermit(id: number): void {
    this.filters.update((f) => {
      const ids = f.permitIds ?? [];
      return { ...f, permitIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] };
    });
    this.refresh();
  }

  clearPermits(): void {
    this.filters.update((f) => ({ ...f, permitIds: [] }));
    this.refresh();
  }

  togglePurchaseOrder(id: number): void {
    this.filters.update((f) => {
      const ids = f.purchaseOrderIds ?? [];
      return {
        ...f,
        purchaseOrderIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
      };
    });
    this.refresh();
  }

  clearPurchaseOrders(): void {
    this.filters.update((f) => ({ ...f, purchaseOrderIds: [] }));
    this.refresh();
  }

  isPurchaseOrderSelected(id: number): boolean {
    return (this.filters().purchaseOrderIds ?? []).includes(id);
  }

  onPoSearch(event: Event): void {
    this.poSearch.set((event.target as HTMLInputElement).value);
  }

  isPermitSelected(id: number): boolean {
    return (this.filters().permitIds ?? []).includes(id);
  }

  onPermitSearch(event: Event): void {
    this.permitSearch.set((event.target as HTMLInputElement).value);
  }

  resetFilters(): void {
    this.shortcut.set('month');
    this.permitSearch.set('');
    this.poSearch.set('');
    this.filters.set({ ...periodRange('month'), permitIds: [], purchaseOrderIds: [] });
    this.refresh();
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.reportService
      .exportExcel(this.filters())
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) =>
          downloadBlob(
            blob,
            this.i18n.t('reporting.exportFile', { date: new Date().toISOString().slice(0, 10) }),
          ),
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.export'))),
      });
  }
}
