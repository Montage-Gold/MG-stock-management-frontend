import { HttpParams } from '@angular/common/http';

type ParamValue = string | number | boolean | null | undefined;

/**
 * Construit des HttpParams en ignorant les valeurs null, undefined et chaînes vides.
 * Un tableau est envoyé en paramètre répété (ex. permitId=1&permitId=2).
 */
export function toParams(values: Record<string, ParamValue | readonly ParamValue[]>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    const list = Array.isArray(value) ? value : [value];
    for (const item of list) {
      if (item !== null && item !== undefined && item !== '') {
        params = params.append(key, item);
      }
    }
  }
  return params;
}
