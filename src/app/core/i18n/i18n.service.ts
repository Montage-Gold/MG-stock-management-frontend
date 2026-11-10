import { Injectable, computed, signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { fr } from './translations/fr';
import { en } from './translations/en';

registerLocaleData(localeFr);

export type Language = 'fr' | 'en';
/** Valeurs à insérer dans le texte ({nom}) : tout objet (ex. une ligne de liste). */
export type TranslationParams = object;

export const LANGUAGES: Language[] = ['fr', 'en'];
const STORAGE_KEY = 'stock_lang';

interface Dictionary {
  [key: string]: string | Dictionary;
}

const DICTIONARIES: Record<Language, Dictionary> = { fr, en };

/**
 * Traductions de l'interface (CDC 3.10) : français par défaut, anglais.
 * La langue est un signal : la changer met à jour l'écran sans rechargement
 * ni perte de saisie. Elle est mémorisée localement et dans le profil
 * utilisateur (voir AuthService).
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly langSignal = signal<Language>(I18nService.initialLanguage());

  readonly lang = this.langSignal.asReadonly();
  /** Identifiant de locale Angular pour les dates et nombres. */
  readonly localeId = computed(() => (this.langSignal() === 'fr' ? 'fr' : 'en-US'));

  constructor() {
    this.applyToDocument(this.langSignal());
  }

  /** Change la langue de l'interface (sans rechargement). */
  use(lang: Language): void {
    if (!LANGUAGES.includes(lang)) return;
    this.langSignal.set(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* stockage indisponible : la langue reste valable pour la session */
    }
    this.applyToDocument(lang);
  }

  /** Texte traduit ; {param} est remplacé par params.param. Clé inconnue => la clé elle-même. */
  t(key: string, params?: TranslationParams): string {
    const lang = this.langSignal();
    const text = I18nService.lookup(DICTIONARIES[lang], key) ?? I18nService.lookup(fr, key) ?? key;
    if (!params) return text;
    const values = params as Record<string, unknown>;
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      values[name] === null || values[name] === undefined ? '' : String(values[name]),
    );
  }

  private applyToDocument(lang: Language): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }

  private static lookup(dictionary: Dictionary, key: string): string | undefined {
    let node: string | Dictionary | undefined = dictionary;
    for (const part of key.split('.')) {
      if (node === undefined || typeof node === 'string') return undefined;
      node = node[part];
    }
    return typeof node === 'string' ? node : undefined;
  }

  private static initialLanguage(): Language {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'fr' || stored === 'en') return stored;
    } catch {
      /* stockage indisponible */
    }
    return 'fr';
  }
}
