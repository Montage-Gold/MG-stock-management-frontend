import { signal } from '@angular/core';
import { Observable, Subscription, finalize } from 'rxjs';
import { PageResponse } from '../../models/product.models';

/** Taille des lots chargés à chaque défilement. */
export const PAGE_SIZE = 30;

/**
 * Chargement progressif d'une liste paginée côté serveur (CDC 3.10) :
 * `reset()` recharge depuis le début (nouveau filtre, enregistrement...),
 * `loadMore()` ajoute le lot suivant à la fin.
 */
export class PagedLoader<T> {
  readonly items = signal<T[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly hasMore = signal(false);

  private nextPage = 0;
  private subscription?: Subscription;

  constructor(
    private readonly fetch: (page: number, size: number) => Observable<PageResponse<T>>,
    private readonly onError: (error: unknown) => void = () => undefined,
    private readonly size = PAGE_SIZE,
  ) {}

  /** Recharge depuis la première page ; annule un chargement en cours. */
  reset(): void {
    this.subscription?.unsubscribe();
    this.nextPage = 0;
    this.hasMore.set(false);
    this.load(true);
  }

  /** Charge le lot suivant s'il en reste et qu'aucun chargement n'est en cours. */
  loadMore(): void {
    if (this.loading() || !this.hasMore()) return;
    this.load(false);
  }

  private load(replace: boolean): void {
    this.loading.set(true);
    const page = this.nextPage;
    this.subscription = this.fetch(page, this.size)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.items.update((current) =>
            replace ? response.content : [...current, ...response.content],
          );
          this.total.set(response.totalElements);
          this.nextPage = page + 1;
          this.hasMore.set(this.nextPage < response.totalPages);
        },
        error: (error) => {
          if (replace) this.items.set([]);
          this.onError(error);
        },
      });
  }
}
