import { periodRange } from './reporting.component';

describe('periodRange (raccourcis de période du reporting)', () => {
  const today = new Date(2026, 10, 10); // 10 novembre 2026

  it('mois en cours', () => {
    expect(periodRange('month', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });

  it('trimestre en cours', () => {
    expect(periodRange('quarter', today)).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange('quarter', new Date(2026, 1, 15))).toEqual({
      from: '2026-01-01',
      to: '2026-03-31',
    });
  });

  it('année en cours', () => {
    expect(periodRange('year', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
});
