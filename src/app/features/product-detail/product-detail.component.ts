import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { MovementService } from '../../core/services/movement.service';
import { Product } from '../../core/models/product.models';
import { StockMovement } from '../../core/models/movement.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, InfiniteListComponent, ...I18N_PIPES],
  selector: 'app-product-detail',
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly movementService = inject(MovementService);
  private readonly i18n = inject(I18nService);

  readonly product = signal<Product | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly movementsError = signal<string | null>(null);

  private productId = 0;

  /** Historique du produit, chargé progressivement au défilement. */
  readonly movements = new PagedLoader<StockMovement>(
    (page, size) => this.movementService.findAll({ productId: this.productId }, page, size),
    (err) =>
      this.movementsError.set(
        apiErrorMessage(err, this.i18n.t('productDetail.movementsLoadError')),
      ),
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.errorMessage.set(this.i18n.t('productDetail.invalidId'));
      this.loading.set(false);
      return;
    }
    this.productId = id;

    this.productService.findById(id).subscribe({
      next: (p) => {
        this.product.set(p);
        this.loading.set(false);
        this.movements.reset();
      },
      error: () => {
        this.errorMessage.set(this.i18n.t('productDetail.notFound'));
        this.loading.set(false);
      },
    });
  }
}
