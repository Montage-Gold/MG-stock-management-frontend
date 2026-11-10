import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { LocalizedNumberPipe } from './i18n.pipes';
import { fr } from './translations/fr';
import { en } from './translations/en';

/** Liste de toutes les clés (chemins) d'un dictionnaire. */
function keys(node: object, prefix = ''): string[] {
  return Object.entries(node).flatMap(([k, v]) =>
    typeof v === 'string' ? [prefix + k] : keys(v as object, `${prefix}${k}.`),
  );
}

describe('I18nService', () => {
  let service: I18nService;

  beforeEach(() => {
    localStorage.removeItem('stock_lang');
    TestBed.configureTestingModule({});
    service = TestBed.inject(I18nService);
  });

  it('est en français par défaut', () => {
    expect(service.lang()).toBe('fr');
    expect(service.t('nav.products')).toBe('Produits');
  });

  it('change de langue sans rechargement et la mémorise', () => {
    service.use('en');
    expect(service.t('nav.products')).toBe('Products');
    expect(localStorage.getItem('stock_lang')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('remplace les paramètres', () => {
    expect(service.t('importReport.line', { row: 3, message: 'KO' })).toBe('Ligne 3 : KO');
  });

  it('renvoie la clé si elle est inconnue', () => {
    expect(service.t('inconnu.cle')).toBe('inconnu.cle');
  });

  it('a les mêmes clés en français et en anglais', () => {
    expect(keys(en).sort()).toEqual(keys(fr).sort());
  });

  it('formate les nombres selon la langue', () => {
    const pipe = TestBed.runInInjectionContext(() => new LocalizedNumberPipe());
    expect(pipe.transform(2000)).toBe('2 000');
    service.use('en');
    expect(pipe.transform(2000)).toBe('2,000');
  });
});
