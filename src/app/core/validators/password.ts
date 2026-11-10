import { Validators } from '@angular/forms';

/**
 * Politique de mot de passe (identique au backend, PasswordPolicy) :
 * au moins 8 caractères, dont au moins une lettre et un chiffre.
 */
export const PASSWORD_HINT = '8 caractères minimum, dont une lettre et un chiffre';

export const passwordPolicyValidator = Validators.pattern(/^(?=.*[A-Za-z])(?=.*[0-9]).{8,}$/);
