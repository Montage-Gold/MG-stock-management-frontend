import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, Subject, catchError, debounceTime, finalize, of, switchMap } from 'rxjs';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { SupplierService } from '../../core/services/supplier.service';
import { ProductService } from '../../core/services/product.service';
import { MovementService } from '../../core/services/movement.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';
import { AuthService } from '../../core/services/auth.service';
import { PurchaseOrder, PurchaseOrderRequest } from '../../core/models/po.models';
import { SupplierLite } from '../../core/models/supplier.models';
import { ProductLite } from '../../core/models/product.models';
import { StockMovement } from '../../core/models/movement.models';
import { Permit, StorageLocation } from '../../core/models/reference-data.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { downloadBlob } from '../../core/http/download';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';
import { poStatusClass, receivedPercent } from './po-status';
import { CanComponentDeactivate } from '../../core/guards/unsaved-changes.guard';

/** Ligne en cours de saisie (brouillon). Prix en MRU. */
interface EditableLine {
  productId: number;
  reference: string;
  name: string;
  quantity: number;
  unitPrice: number | null;
}

type ReasonAction = 'reject' | 'cancel' | 'close';

/**
 * Fiche bon de commande (CDC 3.7) : saisie en brouillon (en-tête + lignes),
 * puis actions selon le statut et le rôle (soumission, approbation / rejet,
 * envoi, réception, clôture, annulation), historique et entrées de stock liées.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, ...I18N_PIPES],
  selector: 'app-purchase-order-detail',
  templateUrl: './purchase-order-detail.component.html',
  styleUrl: './purchase-order-detail.component.scss',
})
export class PurchaseOrderDetailComponent implements OnInit, CanComponentDeactivate {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(PurchaseOrderService);
  private readonly supplierService = inject(SupplierService);
  private readonly productService = inject(ProductService);
  private readonly movementService = inject(MovementService);
  private readonly referenceData = inject(ReferenceDataService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  private readonly fb = new FormBuilder();

  readonly statusClass = poStatusClass;
  readonly percent = receivedPercent;

  readonly po = signal<PurchaseOrder | null>(null);
  readonly isNew = signal(false);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly dirty = signal(false);

  readonly suppliers = signal<SupplierLite[]>([]);
  readonly permits = signal<Permit[]>([]);
  readonly locations = signal<StorageLocation[]>([]);
  readonly activeLocations = computed(() => this.locations().filter((l) => l.active));
  readonly activePermits = computed(() => this.permits().filter((p) => p.active));
  readonly receipts = signal<StockMovement[]>([]);

  // ---- Saisie (brouillon)
  readonly form = this.fb.nonNullable.group({
    supplierId: [null as number | null, Validators.required],
    permitId: [null as number | null],
    deliveryLocationId: [null as number | null, Validators.required],
    orderDate: [new Date().toISOString().slice(0, 10), Validators.required],
    expectedDate: [''],
    comment: ['', Validators.maxLength(255)],
  });
  readonly lines = signal<EditableLine[]>([]);
  readonly linesError = signal(false);
  readonly total = computed(() =>
    this.lines().reduce((sum, l) => sum + (l.unitPrice ?? 0) * (l.quantity || 0), 0),
  );

  // ---- Ajout de produit par recherche avec suggestions
  readonly productQuery = this.fb.control('', { nonNullable: true });
  readonly suggestions = signal<ProductLite[]>([]);
  readonly searching = signal(false);
  private readonly query$ = new Subject<string>();

  readonly editable = computed(() => this.isNew() || this.po()?.status === 'DRAFT');

  // ---- Actions disponibles selon le statut et le rôle
  readonly canSubmit = computed(() => this.po()?.status === 'DRAFT');
  readonly canDelete = computed(() => this.po()?.status === 'DRAFT');
  readonly canApprove = computed(() => this.po()?.status === 'SUBMITTED' && this.auth.isAdmin());
  readonly canSend = computed(() => this.po()?.status === 'APPROVED');
  readonly canExport = computed(() => {
    const s = this.po()?.status;
    return !!s && !['DRAFT', 'SUBMITTED', 'CANCELLED'].includes(s);
  });
  readonly canReceive = computed(() => {
    const s = this.po()?.status;
    return s === 'SENT' || s === 'PARTIALLY_RECEIVED';
  });
  readonly canClose = computed(() => {
    const s = this.po()?.status;
    return s === 'RECEIVED' || s === 'PARTIALLY_RECEIVED';
  });
  readonly canCancel = computed(() => {
    const p = this.po();
    return (
      !!p &&
      ['DRAFT', 'SUBMITTED', 'APPROVED', 'SENT'].includes(p.status) &&
      p.receivedQuantity === 0
    );
  });

  // ---- Modales
  readonly reasonAction = signal<ReasonAction | null>(null);
  readonly reason = this.fb.control('', { nonNullable: true });
  readonly reasonRequired = computed(
    () => this.reasonAction() !== 'close' || this.po()?.status === 'PARTIALLY_RECEIVED',
  );
  readonly confirmDelete = signal(false);
  readonly receptionOpen = signal(false);
  readonly receptionLocationId = signal<number | null>(null);
  readonly receptionReference = this.fb.control('', { nonNullable: true });
  readonly receptionQuantities = signal<Record<number, number>>({});
  readonly confirmOverReceipt = signal(false);
  readonly overReceipt = computed(() => {
    const quantities = this.receptionQuantities();
    return (this.po()?.lines ?? []).some((l) => (quantities[l.id] ?? 0) > l.remainingQuantity);
  });
  readonly modalError = signal<string | null>(null);

  ngOnInit(): void {
    // F7 : signaler l'échec de chargement des listes déroulantes.
    const onRefError = () => this.errorMessage.set(this.i18n.t('errors.referenceData'));
    this.supplierService.findLite().subscribe({ next: (list) => this.suppliers.set(list), error: onRefError });
    this.referenceData.permitList(false).subscribe({ next: (list) => this.permits.set(list), error: onRefError });
    this.referenceData.locations().subscribe({ next: (list) => this.locations.set(list), error: onRefError });
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.dirty.set(true));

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
      .subscribe((list) => this.suggestions.set(list));

    const id = this.route.snapshot.paramMap.get('id');
    if (!id || id === 'new') {
      this.isNew.set(true);
      this.loading.set(false);
      this.dirty.set(false);
      return;
    }
    this.load(Number(id));
  }

  private load(id: number): void {
    this.loading.set(true);
    this.service
      .findById(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (po) => this.show(po),
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('po.notFound'))),
      });
  }

  /** Affiche le PO (et réinitialise la saisie si c'est un brouillon). */
  private show(po: PurchaseOrder): void {
    this.po.set(po);
    this.form.reset(
      {
        supplierId: po.supplierId,
        permitId: po.permitId ?? null,
        deliveryLocationId: po.deliveryLocationId,
        orderDate: po.orderDate,
        expectedDate: po.expectedDate ?? '',
        comment: po.comment ?? '',
      },
      { emitEvent: false },
    );
    this.lines.set(
      (po.lines ?? []).map((l) => ({
        productId: l.productId,
        reference: l.productReference,
        name: l.productName,
        quantity: l.orderedQuantity,
        unitPrice: l.unitPrice,
      })),
    );
    this.dirty.set(false);
    this.movementService
      .findAll({ purchaseOrderId: po.id }, 0, 100)
      .subscribe((page) => this.receipts.set(page.content));
  }

  // ------------------------------------------------------------ quitter la page (F8)

  /** Demande confirmation avant de quitter si un brouillon a des modifications non enregistrées. */
  canDeactivate(): boolean {
    if (!this.dirty() || !this.editable()) return true;
    return window.confirm(this.i18n.t('po.unsavedConfirm'));
  }

  /** Prévient aussi lors d'une fermeture / rechargement de l'onglet. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty() && this.editable()) {
      event.preventDefault();
    }
  }

  // ------------------------------------------------------------ lignes

  onProductQuery(): void {
    const q = this.productQuery.value;
    this.searching.set(q.trim().length >= 2);
    this.suggestions.set([]);
    this.query$.next(q);
  }

  addProduct(product: ProductLite): void {
    this.suggestions.set([]);
    this.productQuery.setValue('');
    if (this.lines().some((l) => l.productId === product.id)) return;
    this.lines.update((lines) => [
      ...lines,
      {
        productId: product.id,
        reference: product.reference,
        name: product.name,
        quantity: 1,
        unitPrice: null,
      },
    ]);
    this.linesError.set(false);
    this.dirty.set(true);
  }

  updateLine(index: number, key: 'quantity' | 'unitPrice', event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = raw === '' ? null : Number(raw);
    this.lines.update((lines) =>
      lines.map((l, i) =>
        i === index ? { ...l, [key]: key === 'quantity' ? (value ?? 0) : value } : l,
      ),
    );
    this.dirty.set(true);
  }

  removeLine(index: number): void {
    this.lines.update((lines) => lines.filter((_, i) => i !== index));
    this.dirty.set(true);
  }

  private linesValid(): boolean {
    const lines = this.lines();
    return (
      lines.length > 0 &&
      lines.every(
        (l) =>
          l.quantity >= 1 &&
          Number.isInteger(l.quantity) &&
          l.unitPrice !== null &&
          l.unitPrice >= 0,
      )
    );
  }

  // ------------------------------------------------------------ actions

  save(): void {
    if (this.form.invalid || !this.linesValid()) {
      this.form.markAllAsTouched();
      this.linesError.set(!this.linesValid());
      return;
    }
    const v = this.form.getRawValue();
    const request: PurchaseOrderRequest = {
      supplierId: Number(v.supplierId),
      permitId: v.permitId ? Number(v.permitId) : null,
      deliveryLocationId: Number(v.deliveryLocationId),
      orderDate: v.orderDate,
      expectedDate: v.expectedDate || null,
      comment: v.comment || undefined,
      lines: this.lines().map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: l.unitPrice ?? 0,
      })),
    };
    const current = this.po();
    this.run(
      current ? this.service.update(current.id, request) : this.service.create(request),
      (po) => {
        if (!current) {
          this.isNew.set(false);
          this.router.navigate(['/purchase-orders', po.id], { replaceUrl: true });
        }
      },
    );
  }

  submit(): void {
    this.run(this.service.submit(this.po()!.id));
  }

  approve(): void {
    this.run(this.service.approve(this.po()!.id));
  }

  send(): void {
    this.run(this.service.send(this.po()!.id));
  }

  exportExcel(): void {
    const po = this.po()!;
    this.busy.set(true);
    this.service
      .exportExcel(po.id)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (blob) => downloadBlob(blob, `${po.number}.xlsx`),
        error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.export'))),
      });
  }

  openReason(action: ReasonAction): void {
    this.reasonAction.set(action);
    this.reason.reset('');
    this.modalError.set(null);
  }

  confirmReason(): void {
    const action = this.reasonAction();
    const id = this.po()!.id;
    const reason = this.reason.value.trim();
    if (this.reasonRequired() && !reason) {
      this.modalError.set(this.i18n.t('po.reasonRequired'));
      return;
    }
    const call =
      action === 'reject'
        ? this.service.reject(id, reason)
        : action === 'cancel'
          ? this.service.cancel(id, reason)
          : this.service.close(id, reason || undefined);
    this.run(call, () => this.reasonAction.set(null), true);
  }

  deleteDraft(): void {
    this.busy.set(true);
    this.service
      .delete(this.po()!.id)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/purchase-orders']),
        error: (err) => {
          this.confirmDelete.set(false);
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.delete')));
        },
      });
  }

  openReception(): void {
    const po = this.po()!;
    const quantities: Record<number, number> = {};
    (po.lines ?? []).forEach((l) => (quantities[l.id] = l.remainingQuantity));
    this.receptionQuantities.set(quantities);
    this.receptionLocationId.set(po.deliveryLocationId);
    this.receptionReference.reset('');
    this.confirmOverReceipt.set(false);
    this.modalError.set(null);
    this.receptionOpen.set(true);
  }

  setReceptionQuantity(lineId: number, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.receptionQuantities.update((q) => ({
      ...q,
      [lineId]: Number.isFinite(value) && value > 0 ? value : 0,
    }));
  }

  setReceptionLocation(event: Event): void {
    this.receptionLocationId.set(Number((event.target as HTMLSelectElement).value));
  }

  confirmReception(): void {
    const locationId = this.receptionLocationId();
    if (!locationId) {
      this.modalError.set(this.i18n.t('movements.locationRequired'));
      return;
    }
    const quantities = this.receptionQuantities();
    this.run(
      this.service.receive(this.po()!.id, {
        storageLocationId: locationId,
        deliveryReference: this.receptionReference.value.trim() || undefined,
        confirmOverReceipt: this.confirmOverReceipt(),
        lines: Object.entries(quantities).map(([lineId, quantity]) => ({
          lineId: Number(lineId),
          quantity,
        })),
      }),
      () => this.receptionOpen.set(false),
      true,
    );
  }

  /** Exécute une action ; le PO renvoyé remplace l'affichage. */
  private run(
    call: Observable<PurchaseOrder>,
    after?: (po: PurchaseOrder) => void,
    inModal = false,
  ): void {
    this.busy.set(true);
    this.errorMessage.set(null);
    this.modalError.set(null);
    call.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (po) => {
        this.show(po);
        after?.(po);
      },
      error: (err) => {
        const message = apiErrorMessage(err, this.i18n.t('errors.save'));
        if (inModal) {
          this.modalError.set(message);
        } else {
          this.errorMessage.set(message);
        }
      },
    });
  }
}
