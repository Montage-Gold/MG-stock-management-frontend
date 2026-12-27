import { Routes } from '@angular/router';
import { authGuard, guestGuard, adminGuard, passwordChangeGuard } from './core/guards/auth.guard';
import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent),
    title: 'titles.login',
  },
  {
    path: 'change-password',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/change-password/change-password.component').then(
        (m) => m.ChangePasswordComponent,
      ),
    title: 'titles.changePassword',
  },
  {
    path: '',
    canActivate: [authGuard, passwordChangeGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
        title: 'titles.dashboard',
      },
      {
        path: 'reporting',
        loadComponent: () =>
          import('./features/reporting/reporting.component').then((m) => m.ReportingComponent),
        title: 'titles.reporting',
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/products/products.component').then((m) => m.ProductsComponent),
        title: 'titles.products',
      },
      {
        path: 'products/:id',
        loadComponent: () =>
          import('./features/product-detail/product-detail.component').then(
            (m) => m.ProductDetailComponent,
          ),
        title: 'titles.productDetail',
      },
      {
        path: 'movements',
        loadComponent: () =>
          import('./features/movements/movements.component').then((m) => m.MovementsComponent),
        title: 'titles.movements',
      },
      {
        path: 'purchase-orders',
        loadComponent: () =>
          import('./features/purchase-orders/purchase-orders.component').then(
            (m) => m.PurchaseOrdersComponent,
          ),
        title: 'titles.purchaseOrders',
      },
      {
        path: 'purchase-orders/:id',
        loadComponent: () =>
          import('./features/purchase-orders/purchase-order-detail.component').then(
            (m) => m.PurchaseOrderDetailComponent,
          ),
        canDeactivate: [unsavedChangesGuard],
        title: 'titles.purchaseOrders',
      },
      {
        path: 'suppliers',
        loadComponent: () =>
          import('./features/suppliers/suppliers.component').then((m) => m.SuppliersComponent),
        title: 'titles.suppliers',
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/categories/categories.component').then((m) => m.CategoriesComponent),
        title: 'titles.categories',
      },
      {
        path: 'reference-data',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/reference-data/reference-data.component').then(
            (m) => m.ReferenceDataComponent,
          ),
        title: 'titles.referenceData',
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/users/users.component').then((m) => m.UsersComponent),
        title: 'titles.users',
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
