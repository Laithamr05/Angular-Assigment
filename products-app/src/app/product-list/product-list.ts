import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { KENDO_BUTTON } from '@progress/kendo-angular-buttons';
import { KENDO_GRID } from '@progress/kendo-angular-grid';
import { AuthService } from '../auth.service';
import { HighlightExpensive } from '../highlight-expensive';
import { ProductDetail } from '../product-detail/product-detail';
import { Product } from '../product';
import { ProductService } from '../product.service';
import { CategoryFilter } from './category-filter';

@Component({
  selector: 'app-product-list',
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    RouterOutlet,
    KENDO_BUTTON,
    KENDO_GRID,
    ProductDetail,
    HighlightExpensive,
    CategoryFilter,
  ],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css',
})
export class ProductList implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly untilDestroyed = takeUntilDestroyed();

  protected readonly productService = inject(ProductService);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly selectedProduct = computed(() =>
    this.productService.products().find((product) => product.id === this.selectedId()),
  );
  protected readonly gridProducts = computed(() =>
    this.productService.products().map((product) => {
      const createdDate = new Date(product.createdAt);
      createdDate.setHours(0, 0, 0, 0);
      return { ...product, createdDate };
    }),
  );
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly deleteError = signal('');

  ngOnInit() {
    this.loadProducts();
  }

  protected loadProducts() {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.productService
      .loadProducts()
      .pipe(this.untilDestroyed)
      .subscribe({
        next: () => this.loading.set(false),
        error: () => {
          this.loading.set(false);
          this.loadFailed.set(true);
        },
      });
  }

  protected onEdit(product: Product) {
    void this.router.navigate(['/products', product.id]);
  }

  protected onDelete(product: Product) {
    if (!this.authService.isLoggedIn()) {
      void this.router.navigate(['/login']);
      return;
    }

    if (confirm('Are you sure you want to delete ' + product.name + '?')) {
      this.deleteError.set('');
      this.productService.deleteProduct(product.id).subscribe({
        error: () => this.deleteError.set('Could not delete the product. Try again.'),
      });
    }
  }
}
