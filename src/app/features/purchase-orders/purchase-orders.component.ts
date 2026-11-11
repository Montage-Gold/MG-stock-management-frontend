import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { SupplierService } from '../../core/services/supplier.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { PO_STATUSES, PurchaseOrder, PurchaseOrderFilters } from '../../core/models/po.models';
import { SupplierLite } from '../../core/models/supplier.models';
import { Permit } from '../../core/models/reference-data.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';
import { poStatusClass, receivedPercent } from './po-status';

/** Liste des bons de commande (CDC 3.7) : recherche, filtres, écart commandé / reçu. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, RouterLink, ...I18N_PIPES],
  selector: 'app-purchase-orders',
  templateUrl: './purchase-orders.component.html',
  styleUrl: './purchase-orders.component.scss',
})
export class PurchaseOrdersComponent implements OnInit {
  private readonly service = inject(PurchaseOrderService);
  private readonly supplierService = inject(SupplierService);
  private readonly referenceData = inject(ReferenceDataService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);

  readonly statuses = PO_STATUSES;
  readonly statusClass = poStatusClass;
  readonly percent = receivedPercent;

  readonly suppliers = signal<SupplierLite[]>([]);
  readonly permits = signal<Permit[]>([]);
  readonly filters = signal<PurchaseOrderFilters>({});
  readonly errorMessage = signal<string | null>(null);

  readonly list = new PagedLoader<PurchaseOrder>(
    (page, size) => this.service.findAll(this.filters(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('po.loadError'))),
  );

  ngOnInit(): void {
    this.supplierService.findLite().subscribe((list) => this.suppliers.set(list));
    this.referenceData.permitList(false).subscribe((list) => this.permits.set(list));
    this.list.reset();
  }

  setFilter(key: keyof PurchaseOrderFilters, event: Event): void {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const numeric = key === 'supplierId' || key === 'permitId';
    this.filters.update((f) => ({ ...f, [key]: raw === '' ? null : numeric ? Number(raw) : raw }));
    this.list.reset();
  }

  resetFilters(): void {
    this.filters.set({});
    this.list.reset();
  }

  open(po: PurchaseOrder): void {
    this.router.navigate(['/purchase-orders', po.id]);
  }
}
