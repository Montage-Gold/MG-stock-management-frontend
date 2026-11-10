import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatDate, formatNumber } from '@angular/common';
import { I18nService, TranslationParams } from './i18n.service';

/**
 * Pipes impurs : ils lisent le signal de langue, donc l'affichage suit
 * immédiatement un changement de langue, y compris en OnPush.
 */

/** {{ 'products.title' | t }} ou {{ 'products.count' | t: { count: n } }} */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(key: string, params?: TranslationParams): string {
    return this.i18n.t(key, params);
  }
}

/** Nombre au format de la langue choisie : {{ value | num: '1.0-2' }} */
@Pipe({ name: 'num', pure: false })
export class LocalizedNumberPipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(value: number | null | undefined, digitsInfo = '1.0-0'): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '';
    return formatNumber(value, this.i18n.localeId(), digitsInfo);
  }
}

/** Date au format de la langue choisie : {{ value | dt }} ou {{ value | dt: 'date' }} */
@Pipe({ name: 'dt', pure: false })
export class LocalizedDatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(
    value: string | Date | null | undefined,
    kind: 'datetime' | 'date' = 'datetime',
  ): string {
    if (!value) return '';
    const format = kind === 'date' ? 'shortDate' : 'short';
    return formatDate(value, format, this.i18n.localeId());
  }
}

/** Ensemble à importer dans les composants. */
export const I18N_PIPES = [TranslatePipe, LocalizedNumberPipe, LocalizedDatePipe] as const;
