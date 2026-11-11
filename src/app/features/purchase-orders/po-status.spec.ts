import { poStatusClass, receivedPercent } from './po-status';
import { PO_STATUSES } from '../../core/models/po.models';

describe('po-status', () => {
  it('donne une classe de badge à chaque statut', () => {
    for (const status of PO_STATUSES) {
      expect(poStatusClass(status)).toMatch(/^badge-/);
    }
    expect(poStatusClass('CANCELLED')).toBe('badge-danger');
  });

  it('calcule le pourcentage reçu, borné à 100', () => {
    expect(receivedPercent(0, 0)).toBe(0);
    expect(receivedPercent(15, 11)).toBe(73);
    expect(receivedPercent(10, 12)).toBe(100);
  });
});
