import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, LANGUAGES, Language } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly languages = LANGUAGES;

  readonly menuOpen = signal(false);

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  /**
   * Changement de langue sans rechargement ni perte de saisie (CDC 3.10) ;
   * la langue est ensuite mémorisée dans le profil.
   */
  changeLanguage(event: Event): void {
    const lang = (event.target as HTMLSelectElement).value as Language;
    this.auth.changeLanguage(lang).subscribe({
      // Échec d'enregistrement du profil : la langue reste appliquée pour la session.
      error: () => undefined,
    });
  }
}
