import { Component, EventEmitter, Input, Output } from "@angular/core";

/** M2.3: a failed load is shown as a failure with a retry, never as an empty page. */
@Component({
  selector: "ck-load-error",
  standalone: true,
  template: `
    <div class="ck-alert ck-alert--danger ck-mb-xl ck-load-error" role="alert">
      <span>{{ message }}</span>
      <button type="button" class="ck-btn ck-btn--secondary ck-btn--sm" (click)="retry.emit()">Retry</button>
    </div>
  `,
})
export class CkLoadErrorComponent {
  @Input() message = "This data could not be loaded.";
  @Output() readonly retry = new EventEmitter<void>();
}
