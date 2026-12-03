import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Observable, map, of, switchMap, tap } from 'rxjs';
import { Product } from './product';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private apiUrl = '/api/products';

  products = signal<Product[]>([]);
  categories = ['Electronics', 'Clothes', 'Books', 'Food', 'Other'];

  constructor(private http: HttpClient) {}

  loadProducts(): Observable<Product[]> {
    const previousProducts = this.products();
    return this.http.get<Product[]>(this.apiUrl).pipe(
      switchMap((products) => {
        if (this.products() !== previousProducts) {
          return this.loadProducts();
        }
        this.products.set(products);
        return of(products);
      }),
    );
  }

  getProduct(id: number) {
    return this.http.get<Product>(this.apiUrl + '/' + id);
  }

  addProduct(product: { name: string; price: number; category: string }) {
    return this.http
      .post<Product>(this.apiUrl, product)
      .pipe(tap((newProduct) => this.products.update((products) => [...products, newProduct])));
  }

  updateProduct(product: Product) {
    return this.http
      .put<Product>(this.apiUrl + '/' + product.id, product)
      .pipe(
        tap((updated) =>
          this.products.update((products) =>
            products.map((current) => (current.id === updated.id ? updated : current)),
          ),
        ),
      );
  }

  suggestCategory(name: string) {
    return this.http
      .post<{ category: string }>('/ai/suggest-category', { name, categories: this.categories })
      .pipe(map((response) => response.category));
  }

  deleteProduct(id: number) {
    return this.http
      .delete(this.apiUrl + '/' + id)
      .pipe(tap(() => this.products.update((products) => products.filter((p) => p.id !== id))));
  }
}
