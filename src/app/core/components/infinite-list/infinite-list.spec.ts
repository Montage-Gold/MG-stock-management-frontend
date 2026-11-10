import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { InfiniteListComponent } from './infinite-list';
import { PagedLoader } from './paged-loader';
import { PageResponse } from '../../models/product.models';

describe('InfiniteListComponent', () => {
  beforeEach(async () => {
    localStorage.removeItem('stock_lang');
    await TestBed.configureTestingModule({ imports: [InfiniteListComponent] }).compileComponents();
  });

  it("affiche le message d'état vide", () => {
    const fixture = TestBed.createComponent(InfiniteListComponent);
    fixture.componentRef.setInput('empty', true);
    fixture.componentRef.setInput('emptyMessage', 'Aucun résultat.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucun résultat.');
  });

  it('affiche le total en fin de liste, sans boutons de pagination', () => {
    const fixture = TestBed.createComponent(InfiniteListComponent);
    fixture.componentRef.setInput('total', 42);
    fixture.componentRef.setInput('hasMore', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('42');
    expect(fixture.nativeElement.querySelectorAll('button').length).toBe(0);
  });
});

describe('PagedLoader', () => {
  const page = (n: number, total: number, size = 2): PageResponse<number> => ({
    content: Array.from({ length: Math.min(size, total - n * size) }, (_, i) => n * size + i),
    totalElements: total,
    totalPages: Math.ceil(total / size),
    size,
    number: n,
  });

  it('charge par lots et ajoute à la fin', () => {
    const loader = new PagedLoader<number>((p) => of(page(p, 5)), undefined, 2);
    loader.reset();
    expect(loader.items()).toEqual([0, 1]);
    expect(loader.hasMore()).toBe(true);
    loader.loadMore();
    loader.loadMore();
    expect(loader.items()).toEqual([0, 1, 2, 3, 4]);
    expect(loader.hasMore()).toBe(false);
    expect(loader.total()).toBe(5);
  });

  it('repart du début après reset', () => {
    const loader = new PagedLoader<number>((p) => of(page(p, 5)), undefined, 2);
    loader.reset();
    loader.loadMore();
    loader.reset();
    expect(loader.items()).toEqual([0, 1]);
  });
});
