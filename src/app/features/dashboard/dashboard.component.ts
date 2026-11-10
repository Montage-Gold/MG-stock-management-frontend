import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { DashboardService } from '../../core/services/dashboard.service';
import { DashboardStats, RestockItem } from '../../core/models/dashboard.models';
import { apiErrorMessage } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ...I18N_PIPES],
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly i18n = inject(I18nService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly restockList = signal<RestockItem[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    // forkJoin : les deux requetes sont couplées, loading se termine dans tous les cas.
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
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('dashboard.loadError'))),
      });
  }
}
