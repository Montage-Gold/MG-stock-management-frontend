import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { CategoryService } from '../../core/services/category.service';
import { AuthService } from '../../core/services/auth.service';
import { Category, CategoryRequest } from '../../core/models/category.models';
import { InfiniteListComponent } from '../../core/components/infinite-list/infinite-list';
import { PagedLoader } from '../../core/components/infinite-list/paged-loader';
import { apiErrorMessage } from '../../core/http/api-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { I18N_PIPES } from '../../core/i18n/i18n.pipes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InfiniteListComponent, ReactiveFormsModule, ...I18N_PIPES],
  selector: 'app-categories',
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss',
})
export class CategoriesComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly i18n = inject(I18nService);
  readonly auth = inject(AuthService);
  private readonly fb = new FormBuilder();

  readonly search = signal('');

  readonly list = new PagedLoader<Category>(
    (page, size) => this.categoryService.findAll(this.search(), page, size),
    (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('categories.loadError'))),
  );

  readonly modalOpen = signal(false);
  readonly categoryInEdit = signal<Category | null>(null);
  readonly deleteInProgress = signal<Category | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly saving = signal(false);
  readonly deleting = signal(false);

  readonly canDelete = computed(() => this.auth.isAdmin());

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    code: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{2,10}$/)]],
    description: ['', [Validators.maxLength(255)]],
  });

  ngOnInit(): void {
    this.list.reset();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.list.reset();
  }

  openCreate(): void {
    this.categoryInEdit.set(null);
    this.errorMessage.set(null);
    this.form.reset({ name: '', code: '', description: '' });
    this.modalOpen.set(true);
  }

  openEdit(category: Category): void {
    this.categoryInEdit.set(category);
    this.errorMessage.set(null);
    this.form.reset({
      name: category.name,
      code: category.code,
      description: category.description ?? '',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.errorMessage.set(null);
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: CategoryRequest = {
      name: value.name.trim(),
      code: value.code.trim().toUpperCase(),
      description: value.description.trim() || undefined,
    };

    const call = this.categoryInEdit()
      ? this.categoryService.update(this.categoryInEdit()!.id, request)
      : this.categoryService.create(request);

    this.saving.set(true);
    call.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.closeModal();
        this.list.reset();
      },
      error: (err) => this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.save'))),
    });
  }

  confirmDelete(category: Category): void {
    this.deleteInProgress.set(category);
  }

  delete(): void {
    const category = this.deleteInProgress();
    if (!category || this.deleting()) return;

    this.deleting.set(true);
    this.categoryService
      .delete(category.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.deleteInProgress.set(null);
          this.list.reset();
        },
        error: (err) => {
          this.errorMessage.set(apiErrorMessage(err, this.i18n.t('errors.delete')));
          this.deleteInProgress.set(null);
        },
      });
  }
}
