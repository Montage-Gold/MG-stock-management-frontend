import { CanDeactivateFn } from '@angular/router';

/**
 * Composant dont on peut vérifier, avant de quitter la route, s'il reste des
 * modifications non enregistrées (F8). Il décide lui-même du message affiché.
 */
export interface CanComponentDeactivate {
  canDeactivate(): boolean;
}

/** Empêche de quitter une route si le composant signale des modifications non enregistrées. */
export const unsavedChangesGuard: CanDeactivateFn<CanComponentDeactivate> = (component) =>
  component?.canDeactivate ? component.canDeactivate() : true;
