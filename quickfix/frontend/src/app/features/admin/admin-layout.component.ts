import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Frame for administration pages. Phase 8 adds a section sidebar here. */
@Component({
  selector: 'qf-admin-layout',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="qf-container"><router-outlet /></div>`,
})
export class AdminLayoutComponent {}
