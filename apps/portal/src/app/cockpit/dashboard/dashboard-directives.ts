import {
  Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy, PLATFORM_ID, Renderer2, RendererStyleFlags2, inject,
} from "@angular/core";
import { isPlatformBrowser } from "@angular/common";

/**
 * Hands data values (a bar's fill, the selected index, a score) to CSS as custom properties.
 * Only numbers travel this way; every visual rule stays in styles.css.
 */
@Directive({ selector: "[ckVars]", standalone: true })
export class CkVarsDirective implements OnChanges {
  @Input() ckVars: Record<string, string | number> = {};
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly r = inject(Renderer2);

  ngOnChanges(): void {
    for (const [k, v] of Object.entries(this.ckVars)) {
      this.r.setStyle(this.el.nativeElement, k, String(v), RendererStyleFlags2.DashCase);
    }
  }
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** A figure that counts to its value from wherever it is now. */
@Directive({ selector: "[ckCount]", standalone: true })
export class CkCountDirective implements OnChanges, OnDestroy {
  @Input() ckCount: number | null | undefined = 0;
  @Input() ckFormat: (n: number) => string = (n) => Math.round(n).toLocaleString("en-US");
  @Input() ckDelay = 0;
  @Input() ckDuration = 1200;

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private current = 0;
  private raf = 0;
  private timer = 0;

  ngOnChanges(): void {
    this.stop();
    const to = this.ckCount;
    const el = this.el.nativeElement;
    if (to == null) { el.textContent = "—"; this.current = 0; return; }
    if (!this.browser || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = this.ckFormat(to);
      this.current = to;
      return;
    }
    const from = this.current;
    el.textContent = this.ckFormat(from);
    this.zone.runOutsideAngular(() => {
      this.timer = window.setTimeout(() => {
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / this.ckDuration);
          this.current = from + (to - from) * easeOut(t);
          el.textContent = this.ckFormat(this.current);
          if (t < 1) this.raf = requestAnimationFrame(tick);
        };
        this.raf = requestAnimationFrame(tick);
      }, this.ckDelay);
    });
  }

  ngOnDestroy(): void { this.stop(); }

  private stop(): void {
    if (!this.browser) return;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
  }
}
