import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, catchError, debounceTime, finalize, of, switchMap } from 'rxjs';
import { MovementService } from '../../core/services/movement.service';
import { ProductService } from '../../core/services/product.service';
import { SupplierService } from '../../core/services/supplier.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import {
  MovementAuthor,
  MovementFilters,
  MovementType,
  StockMovement,
  StockMovementRequest,
} from '../../core/models/movement.models';
import { ProductLite } from '../../core/models/product.models';
import { SupplierLite } from '../../core/models/supplier.models';
import { Permit, StorageLocation } from '../../core/models/reference-data.models';
import { PurchaseOrderLite } from '../../core/models/po.models';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { RouterLink } from '@angular/router';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, ReactiveFormsModule, RouterLink, ...I18N_PIPES],
  selector: 'app-movements',
  templateUrl: './movements.component.html',
  styleUrl: './movements.component.scss',
})
export class MovementsComponent implements OnInit {
  private readonly movementService = inject(MovementService);
  private readonly productService = inject(ProductService);
  private readonly supplierService = inject(SupplierService);
  private readonly referenceData = inject(ReferenceDataService);
  private readonly purchaseOrderService = inject(PurchaseOrderService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = new FormBuilder();

  readonly products = signal<ProductLite[]>([]);
  readonly suppliers = signal<SupplierLite[]>([]);
  readonly locations = signal<StorageLocation[]>([]);
  readonly permits = signal<Permit[]>([]);
  readonly authors = signal<MovementAuthor[]>([]);
  readonly purchaseOrders = signal<PurchaseOrderLite[]>([]);

  readonly activeLocations = computed(() => this.locations().filter((l) => l.active));
  readonly activePermits = computed(() => this.permits().filter((p) => p.active));

  // Filtres de l'historique (CDC 3.4)
  readonly filters = signal<MovementFilters>({});

  readonly list = new PagedLoader<StockMovement>(
    (page, size) => this.movementService.findAll(this.filters(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('movements.loadError'))),
  );

  readonly modalOpen = signal(false);
  readonly selectedType = signal<MovementType>('IN');
  readonly errorMessage = signal<string | null>(null);
  readonly exporting = signal(false);
  readonly saving = signal(false);

  readonly cancelTarget = signal<StockMovement | null>(null);
  readonly cancelReason = this.fb.control<string>('', { nonNullable: true });
  readonly canceling = signal(false);
  readonly cancelError = signal<string | null>(null);

  // Recherche du produit avec suggestions (référence, nom, description, catégorie)
  readonly productQuery = this.fb.control<string>('', { nonNullable: true });
  readonly suggestions = signal<ProductLite[]>([]);
  readonly suggestionIndex = signal(-1);
  readonly searching = signal(false);
  readonly selectedProduct = signal<ProductLite | null>(null);
  private readonly query$ = new Subject<string>();

  readonly form = this.fb.nonNullable.group({
    productId: [null as number | null, Validators.required],
    storageLocationId: [null as number | null, Validators.required],
    quantity: [1, [Validators.required, Validators.min(1)]],
    reason: ['', Validators.maxLength(255)],
    externalReference: ['', Validators.maxLength(100)],
    supplierId: [null as number | null],
    recipient: ['', Validators.maxLength(150)],
    permitId: [null as number | null],
    unitPrice: [null as number | null, Validators.min(0.01)],
  });

  private readonly formLocationId = toSignal(this.form.controls.storageLocationId.valueChanges, {
    initialValue: null,
  });

  /** Stock disponible du produit sélectionné dans le lieu choisi. */
  readonly availableAtLocation = computed(() => {
    const product = this.selectedProduct();
    const locationId = this.formLocationId();
    if (!product || !locationId) return null;
    return (
      product.stockByLocation?.find((l) => l.storageLocationId === Number(locationId))?.quantity ??
      0
    );
  });

  ngOnInit(): void {
    this.list.reset();
    this.productService.findLite().subscribe({
      next: (list) => this.products.set(list),
      error: () => this.errorMessage.set(this.i18n.t('movements.productsLoadError')),
    });
    this.supplierService.findLite().subscribe({
      next: (list) => this.suppliers.set(list),
      error: () => this.errorMessage.set(this.i18n.t('movements.suppliersLoadError')),
    });
    // F7 : signaler l'échec de chargement des listes déroulantes.
    const onRefError = () => this.errorMessage.set(this.i18n.t('errors.referenceData'));
    this.referenceData.locations().subscribe({ next: (list) => this.locations.set(list), error: onRefError });
    this.referenceData.permitList(false).subscribe({ next: (list) => this.permits.set(list), error: onRefError });
    this.movementService.authors().subscribe({ next: (list) => this.authors.set(list), error: onRefError });
    this.purchaseOrderService.lite().subscribe({ next: (list) => this.purchaseOrders.set(list), error: onRefError });

    this.query$
      .pipe(
        debounceTime(250),
        switchMap((q) => {
          if (q.trim().length < 2) {
            this.searching.set(false);
            return of([] as ProductLite[]);
          }
          return this.productService.suggest(q.trim()).pipe(
            catchError(() => of([] as ProductLite[])),
            finalize(() => this.searching.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((list) => {
        this.suggestions.set(list);
        this.suggestionIndex.set(list.length ? 0 : -1);
      });
  }

  /** Met à jour un critère de filtre (valeur vide = pas de filtre) et recharge. */
  setFilter(key: keyof MovementFilters, event: Event): void {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const numeric = [
      'productId',
      'storageLocationId',
      'permitId',
      'purchaseOrderId',
      'userId',
    ].includes(key);
    this.filters.update((f) => ({ ...f, [key]: raw === '' ? null : numeric ? Number(raw) : raw }));
    this.list.reset();
  }

  filterByType(type: MovementType | null): void {
    this.filters.update((f) => ({ ...f, type }));
    this.list.reset();
  }

  resetFilters(): void {
    this.filters.set({});
    this.list.reset();
  }

  // ------------------------------------------------------------- saisie

  openModal(type: MovementType): void {
    this.selectedType.set(type);
    this.errorMessage.set(null);
    this.form.reset({
      productId: null,
      storageLocationId: null,
      quantity: 1,
      reason: '',
      externalReference: '',
      supplierId: null,
      recipient: '',
      permitId: null,
      unitPrice: null,
    });
    this.clearProduct();

    const c = this.form.controls;
    // setValidators (et non addValidators) : pas d'accumulation d'une ouverture à l'autre.
    c.supplierId.setValidators(type === 'IN' ? [Validators.required] : null);
    c.recipient.setValidators(
      type === 'OUT' ? [Validators.required, Validators.maxLength(150)] : null,
    );
    c.permitId.setValidators(type === 'OUT' ? [Validators.required] : null);
    c.supplierId.updateValueAndValidity();
    c.recipient.updateValueAndValidity();
    c.permitId.updateValueAndValidity();

    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.errorMessage.set(null);
  }

  onProductQuery(): void {
    const query = this.productQuery.value;
    // Indicateur immédiat : évite d'afficher « Aucun produit trouvé » pendant le délai de saisie.
    this.searching.set(query.trim().length >= 2);
    this.suggestions.set([]);
    this.query$.next(query);
  }

  onProductKeydown(event: KeyboardEvent): void {
    const list = this.suggestions();
    if (!list.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.suggestionIndex.update((i) => Math.min(i + 1, list.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.suggestionIndex.update((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const product = list[this.suggestionIndex()];
      if (product) this.selectProduct(product);
    } else if (event.key === 'Escape') {
      this.suggestions.set([]);
    }
  }

  selectProduct(product: ProductLite): void {
    this.selectedProduct.set(product);
    this.form.controls.productId.setValue(product.id);
    this.form.controls.productId.markAsTouched();
    this.suggestions.set([]);
    this.productQuery.setValue('');
  }

  clearProduct(): void {
    this.selectedProduct.set(null);
    this.form.controls.productId.setValue(null);
    this.suggestions.set([]);
    this.productQuery.setValue('');
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    if (!value.productId || !value.storageLocationId) return;

    const isEntry = this.selectedType() === 'IN';
    const request: StockMovementRequest = {
      productId: Number(value.productId),
      type: this.selectedType(),
      quantity: value.quantity,
      storageLocationId: Number(value.storageLocationId),
      reason: value.reason || undefined,
      externalReference: value.externalReference || undefined,
      ...(isEntry
        ? { supplierId: value.supplierId ?? undefined, unitPrice: value.unitPrice ?? undefined }
        : { recipient: value.recipient || undefined, permitId: value.permitId ?? undefined }),
    };

    this.saving.set(true);
    this.movementService
      .record(request)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.closeModal();
          this.list.reset();
        },
        error: (err) =>
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('movements.saveError'))),
      });
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.movementService
      .exportExcel(this.filters())
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (blob) =>
          downloadBlob(
            blob,
            this.i18n.t('movements.exportFile', { date: new Date().toISOString().slice(0, 10) }),
          ),
        error: () => this.errorMessage.set(this.i18n.t('errors.export')),
      });
  }

  // ---------------------------------------------------------- annulation

  canCancel(movement: StockMovement): boolean {
    return !movement.reversesId && !movement.reversedById;
  }

  openCancelModal(movement: StockMovement): void {
    this.cancelTarget.set(movement);
    this.cancelReason.reset('');
    this.cancelError.set(null);
  }

  closeCancelModal(): void {
    this.cancelTarget.set(null);
    this.cancelError.set(null);
  }

  confirmCancel(): void {
    const target = this.cancelTarget();
    if (!target) return;

    this.canceling.set(true);
    this.cancelError.set(null);
    const reason = this.cancelReason.value.trim() || undefined;
    this.movementService
      .cancel(target.id, reason)
      .pipe(finalize(() => this.canceling.set(false)))
      .subscribe({
        next: () => {
          this.closeCancelModal();
          this.list.reset();
        },
        error: (err) =>
          this.cancelError.set(apiErrorMessage(err, this.i18n.t('movements.cancelError'))),
      });
  }

  /** Paramètres du récapitulatif d'annulation (textes déjà traduits). */
  cancelSummaryParams(target: StockMovement): Record<string, string | number> {
    return {
      type: this.i18n.t(target.type === 'IN' ? 'movements.inverseExit' : 'movements.inverseEntry'),
      quantity: target.quantity,
      location: target.storageLocationName,
      product: target.productName,
    };
  }
}
