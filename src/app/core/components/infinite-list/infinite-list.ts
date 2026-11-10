import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '../../i18n/i18n.pipes';

/**
 * Liste à défilement continu (CDC 3.10) : la liste se parcourt avec la barre
 * de défilement, les lots suivants se chargent automatiquement à l'approche
 * de la fin, l'en-tête des colonnes reste visible (thead collant).
 * Le tableau est projeté via ng-content.
 */
@Component({
  selector: 'app-infinite-list',
  imports: [TranslatePipe],
  templateUrl: './infinite-list.html',
  styleUrl: './infinite-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InfiniteListComponent implements AfterViewInit, OnDestroy {
  /** Chargement en cours (premier lot ou lot suivant). */
  readonly loading = input(false);
  /** Aucun résultat. */
  readonly empty = input(false);
  /** Message de l'état vide (déjà traduit). */
  readonly emptyMessage = input('');
  /** Il reste des lots à charger. */
  readonly hasMore = input(false);
  /** Nombre total de résultats, affiché en fin de liste. */
  readonly total = input(0);

  /** Demande du lot suivant. */
  readonly loadMore = output<void>();

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly sentinel = viewChild.required<ElementRef<HTMLElement>>('sentinel');
  private observer?: IntersectionObserver;

  constructor() {
    // Après chaque lot : si la fin de liste est encore visible (écran haut,
    // lot court), on enchaîne sans attendre un défilement.
    effect(() => {
      if (!this.loading() && this.hasMore()) {
        queueMicrotask(() => this.requestIfVisible());
      }
    });
  }

  ngAfterViewInit(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) this.request();
      },
      { root: this.scroller().nativeElement, rootMargin: '200px' },
    );
    this.observer.observe(this.sentinel().nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private request(): void {
    if (!this.loading() && this.hasMore()) {
      this.loadMore.emit();
    }
  }

  private requestIfVisible(): void {
    const root = this.scroller()?.nativeElement;
    const sentinel = this.sentinel()?.nativeElement;
    if (!root || !sentinel) return;
    const rootRect = root.getBoundingClientRect();
    if (sentinel.getBoundingClientRect().top <= rootRect.bottom + 200) {
      this.request();
    }
  }
}
