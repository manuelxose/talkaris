import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";
import { PublicLocale } from "../content/public-site";

/**
 * Honest capability proof strip — product facts, not fabricated testimonials.
 */
@Component({
  selector: "app-testimonial-strip",
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="mk-section">
      <div class="mk-wrap">
        <div class="mk-head">
          <p class="mk-eyebrow">{{ locale === "es" ? "Pruebas de producto" : "Product proof" }}</p>
          <h2 class="mk-h2">{{ locale === "es" ? "De la demo a producción sin improvisar" : "From demo to production without improvising" }}</h2>
          <p class="mk-body">
            {{
              locale === "es"
                ? "Capacidades verificables de la plataforma, sin cifras inventadas ni casos ficticios."
                : "Verifiable platform capabilities, with no invented figures or fictional cases."
            }}
          </p>
        </div>
        <div class="mk-grid mk-grid--3">
          <article class="mk-card" *ngFor="let item of proof">
            <div class="mk-card__top"><span class="mk-chip">{{ locale === "es" ? item.metricEs : item.metricEn }}</span></div>
            <h3 class="mk-h3">{{ locale === "es" ? item.titleEs : item.titleEn }}</h3>
            <p>{{ locale === "es" ? item.bodyEs : item.bodyEn }}</p>
          </article>
        </div>
      </div>
    </section>
  `})
export class TestimonialStripComponent {
  @Input() locale: PublicLocale = "es";

  proof = [
    {
      metricEs: "< 5 min",
      metricEn: "< 5 min",
      titleEs: "Widget en producción sin dependencias de build",
      titleEn: "Widget live without build dependencies",
      bodyEs:
        "Un snippet de una línea y una site key despliegan el widget en cualquier web. No hay que tocar tu stack.",
      bodyEn:
        "A one-line snippet and a site key deploy the widget on any site. Your stack stays untouched.",
    },
    {
      metricEs: "Multi-fuente",
      metricEn: "Multi-source",
      titleEs: "Conocimiento gobernado por proyecto",
      titleEn: "Knowledge governed per project",
      bodyEs:
        "Sitemap, HTML, PDF, YouTube, Notion y Gemini File bajo una política de fuentes auditable y reindexable.",
      bodyEn:
        "Sitemap, HTML, PDF, YouTube, Notion and Gemini File under an auditable, re-indexable source policy.",
    },
    {
      metricEs: "Multi-tenant",
      metricEn: "Multi-tenant",
      titleEs: "Aislamiento por tenant con visión global",
      titleEn: "Tenant isolation with global visibility",
      bodyEs:
        "Branding, conocimiento, dominios y analítica separados por tenant, con gobierno central desde superadmin.",
      bodyEn:
        "Branding, knowledge, domains and analytics isolated per tenant, with central governance from superadmin.",
    },
  ];
}
