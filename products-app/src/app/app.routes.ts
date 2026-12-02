import { Routes } from '@angular/router';
import { authGuard } from './auth-guard';
import { AuthPage } from './auth-page/auth-page';
import { ProductList } from './product-list/product-list';
import { ProductForm } from './product-form/product-form';

export const routes: Routes = [
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  { path: 'login', component: AuthPage, title: 'Sign in | Products App' },
  { path: 'signup', component: AuthPage, data: { signup: true }, title: 'Sign up | Products App' },
  {
    path: 'products',
    component: ProductList,
    title: 'Products | Products App',
    children: [
      { path: 'add', component: ProductForm, canActivate: [authGuard] },
      { path: ':id', component: ProductForm, canActivate: [authGuard] },
    ],
  },
  { path: '**', redirectTo: 'products' },
];
