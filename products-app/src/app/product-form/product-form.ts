import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { KENDO_BUTTON } from '@progress/kendo-angular-buttons';
import { Product } from '../product';
import { ProductService } from '../product.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink, KENDO_BUTTON],
  selector: 'app-product-form',
  styleUrl: './product-form.css',
  templateUrl: './product-form.html',
})
export class ProductForm {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly route = inject(ActivatedRoute);
  private product?: Product;

  protected readonly productService = inject(ProductService);
  private readonly productId = this.route.snapshot.paramMap.get('id');
  protected readonly returnUrl = '/products/' + (this.productId ?? 'add');
  protected readonly editing = this.productId !== null;
  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);
  protected readonly sessionExpired = signal(false);
  protected readonly error = signal('');
  protected readonly suggesting = signal(false);
  protected readonly suggestError = signal('');
  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(255),
        Validators.pattern(/\S/),
      ],
    }),
    price: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    category: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());

    if (this.editing) {
      const id = Number(this.productId);
      this.productService
        .getProduct(id)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (product) => {
            this.product = product;
            this.form.reset({
              name: product.name,
              price: product.price,
              category: product.category,
            });
            this.loading.set(false);
          },
          error: (error: HttpErrorResponse) => {
            this.loading.set(false);
            this.sessionExpired.set(error.status === 401);
            this.error.set(
              error.status === 404 ? 'Product not found.' : 'Could not load the product.',
            );
          },
        });
    }
  }

  protected get showForm() {
    return !this.loading() && (!this.editing || this.product !== undefined);
  }

  protected close(event?: Event) {
    event?.preventDefault();
    if (this.saving()) {
      return;
    }

    this.dialog().nativeElement.close();
    void this.router.navigate(['/products'], { replaceUrl: true });
  }

  protected suggestCategory() {
    const name = this.form.controls.name;
    if (name.invalid) {
      name.markAsTouched();
      return;
    }

    this.suggestError.set('');
    this.suggesting.set(true);
    this.productService
      .suggestCategory(name.value.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (category) => {
          this.suggesting.set(false);
          this.form.controls.category.setValue(category);
          this.form.controls.category.markAsTouched();
        },
        error: () => {
          this.suggesting.set(false);
          this.suggestError.set('Could not suggest a category. Choose one yourself.');
        },
      });
  }

  protected save() {
    const { name, price, category } = this.form.getRawValue();
    if (
      !this.showForm ||
      this.form.invalid ||
      price === null ||
      this.saving() ||
      this.sessionExpired()
    ) {
      this.form.markAllAsTouched();
      return;
    }

    this.error.set('');
    this.saving.set(true);
    const values = { name: name.trim(), price, category };
    const request = this.product
      ? this.productService.updateProduct({ ...this.product, ...values })
      : this.productService.addProduct(values);

    request.subscribe({
      next: () => {
        if (!this.destroyRef.destroyed) {
          this.saving.set(false);
          this.close();
        }
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.sessionExpired.set(error.status === 401);
        this.error.set('Could not save the product. Try again.');
      },
    });
  }
}
