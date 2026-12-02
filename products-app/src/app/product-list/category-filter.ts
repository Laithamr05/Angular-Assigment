import { Component, input } from '@angular/core';
import { BaseFilterCellComponent, FilterService } from '@progress/kendo-angular-grid';

@Component({
  selector: 'app-category-filter',
  template: `
    <select
      class="field-control"
      aria-label="Filter by category"
      [value]="category"
      (change)="selectCategory($event)"
    >
      <option value="">All categories</option>
      @for (option of categories(); track option) {
        <option [value]="option">{{ option }}</option>
      }
    </select>
  `,
  styles: `
    select {
      min-height: 2rem;
      padding-block: 0.25rem;
    }

    select:focus-visible {
      outline-offset: 1px;
    }
  `,
})
export class CategoryFilter extends BaseFilterCellComponent {
  readonly categories = input.required<string[]>();

  constructor(filterService: FilterService) {
    super(filterService);
  }

  protected get category(): string {
    return this.filterByField('category')?.value ?? '';
  }

  protected selectCategory(event: Event) {
    const { value } = event.target as HTMLSelectElement;
    this.applyFilter(
      value
        ? this.updateFilter({ field: 'category', operator: 'eq', value })
        : this.removeFilter('category'),
    );
  }
}
