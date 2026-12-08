import { Component, input } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  template: `
    @for (n of rows(); track n) {
      <div class="shimmer mb-3 rounded-3xl" [style.height.px]="height()"></div>
    }
  `,
})
export class Skeleton {
  readonly count = input(3);
  readonly height = input(84);
  protected rows() {
    return Array.from({ length: this.count() }, (_, i) => i);
  }
}
