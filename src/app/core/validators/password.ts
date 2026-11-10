import { Validators } from '@angular/forms';

/**
 * Politique de mot de passe (identique au backend, PasswordPolicy) :
 * au moins 8 caractères, dont au moins une lettre et un chiffre.
 * Le texte d'aide est la clé de traduction 'validation.passwordHint'.
 */
export const passwordPolicyValidator = Validators.pattern(/^(?=.*[A-Za-z])(?=.*[0-9]).{8,}$/);
