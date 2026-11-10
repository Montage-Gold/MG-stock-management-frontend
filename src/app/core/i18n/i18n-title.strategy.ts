import { Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { I18nService } from './i18n.service';

/**
 * Titres d'onglet traduits : le `title` des routes est une clé de traduction
 * (ex. 'titles.products'), recalculée à chaque changement de langue.
 */
@Injectable()
export class I18nTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(I18nService);
  private currentKey: string | undefined;

  constructor() {
    super();
    effect(() => {
      this.i18n.lang();
      this.apply();
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.currentKey = this.buildTitle(snapshot);
    this.apply();
  }

  private apply(): void {
    const suffix = this.i18n.t('app.titleSuffix');
    this.title.setTitle(this.currentKey ? `${this.i18n.t(this.currentKey)} - ${suffix}` : suffix);
  }
}
