import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { DashboardService } from '../../core/services/dashboard.service';
import { DashboardStats, RestockItem } from '../../core/models/dashboard.models';
import { apiErrorMessage } from '../../core/http/api-error';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink],
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly restockList = signal<RestockItem[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    // forkJoin : les deux requetes sont couplées, loading se termine dans tous les cas
    // (succès, erreur ou requête en échec) et une erreur est affichée.
    forkJoin({
      stats: this.dashboardService.getStats(),
      restock: this.dashboardService.getRestockList(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ stats, restock }) => {
          this.stats.set(stats);
          this.restockList.set(restock);
        },
        error: (err) =>
          this.errorMessage.set(apiErrorMessage(err, 'Impossible de charger le tableau de bord.')),
      });
  }

  formatAmount(value: number): string {
    return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value);
  }
}
