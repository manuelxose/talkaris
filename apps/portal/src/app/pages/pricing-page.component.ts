import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, RouterModule } from "@angular/router";
import {
  DEFAULT_PORTAL_SETTINGS,
  getAlternatePublicPage,
  getPublicNavigation,
  getPublicPage,
  PublicLocale,
  PublicPageDefinition,
} from "../content/public-site";
import { PortalSettings, PlatformPublicResponse } from "../core/models";
import { PortalApiService } from "../core/portal-api.service";
import { SeoService } from "../services/seo.service";
import { buildPageSeo } from "../services/seo-utils";
import { MarketingFrameComponent } from "../shared/marketing-frame.component";
import { MkSceneComponent } from "../shared/mk-scene.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";

type Text = Record<PublicLocale, string>;
type Plan = { name: string; price: Text; period: boolean; pitch: Text; features: Text[]; cta: Text; featured?: boolean };
/** A cell is true (included), false (not included) or a text value. */
type Cell = boolean | Text;
type Row = { label: Text; cells: [Cell, Cell, Cell] };

const t = (es: string, en: string): Text => ({ es, en });

const PLANS: Plan[] = [
  {
    name: "Starter",
    price: t("149 €", "€149"),
    period: true,
    pitch: t("Tu primer asistente en producción, sobre tu web y tus documentos", "Your first assistant in production, on your site and documents"),
    features: [
      t("1 proyecto activo", "1 active project"),
      t("Widget configurable", "Configurable widget"),
      t("Fuentes: sitemap, HTML y PDF", "Sources: sitemap, HTML and PDF"),
      t("1.000 conversaciones al mes", "1,000 conversations a month"),
      t("Hasta 5 usuarios", "Up to 5 users"),
      t("Soporte por email", "Email support"),
    ],
    cta: t("Solicitar demo", "Request demo"),
  },
  {
    name: "Growth",
    price: t("399 €", "€399"),
    period: true,
    pitch: t("Para varios productos o superficies con el stack completo", "For several products or surfaces with the full stack"),
    features: [
      t("Hasta 5 proyectos activos", "Up to 5 active projects"),
      t("Todas las fuentes: YouTube, Notion, Gemini File", "All sources: YouTube, Notion, Gemini File"),
      t("10.000 conversaciones al mes", "10,000 conversations a month"),
      t("Hasta 20 usuarios", "Up to 20 users"),
      t("Solicitudes de contacto a tu equipo", "Contact requests to your team"),
      t("Analítica, webhooks y API keys", "Analytics, webhooks and API keys"),
    ],
    cta: t("Solicitar demo", "Request demo"),
    featured: true,
  },
  {
    name: "Enterprise",
    price: t("A medida", "Custom"),
    period: false,
    pitch: t("Plataformas multi-tenant con SLA, marca blanca e integraciones CRM", "Multi-tenant platforms with SLA, white label and CRM integrations"),
    features: [
      t("Proyectos ilimitados", "Unlimited projects"),
      t("Multi-tenant completo", "Full multi-tenant"),
      t("SLA garantizado", "Guaranteed SLA"),
      t("Widget en marca blanca", "White-label widget"),
      t("Integraciones HubSpot y Zendesk", "HubSpot and Zendesk integrations"),
      t("Onboarding dedicado", "Dedicated onboarding"),
    ],
    cta: t("Hablar con ventas", "Talk to sales"),
  },
];

const ROWS: Row[] = [
  { label: t("Proyectos", "Projects"), cells: [t("1", "1"), t("5", "5"), t("Ilimitados", "Unlimited")] },
  { label: t("Conversaciones al mes", "Conversations a month"), cells: [t("1.000", "1,000"), t("10.000", "10,000"), t("A medida", "Custom")] },
  { label: t("Usuarios", "Users"), cells: [t("5", "5"), t("20", "20"), t("Ilimitados", "Unlimited")] },
  { label: t("Widget embebido", "Embedded widget"), cells: [true, true, t("Marca blanca", "White label")] },
  { label: t("Sitemap, HTML y PDF", "Sitemap, HTML and PDF"), cells: [true, true, true] },
  { label: t("YouTube, Notion y Gemini File", "YouTube, Notion and Gemini File"), cells: [false, true, true] },
  { label: t("Solicitudes de contacto a tu equipo", "Contact requests to your team"), cells: [false, true, true] },
  { label: t("Analítica avanzada", "Advanced analytics"), cells: [false, true, true] },
  { label: t("API keys y webhooks", "API keys and webhooks"), cells: [false, true, true] },
  { label: t("Multi-tenant", "Multi-tenant"), cells: [false, false, true] },
  { label: t("SLA", "SLA"), cells: [false, false, true] },
  { label: t("HubSpot y Zendesk", "HubSpot and Zendesk"), cells: [false, false, true] },
  { label: t("Onboarding dedicado", "Dedicated onboarding"), cells: [false, false, true] },
];

@Component({
  selector: "app-pricing-page",
  standalone: true,
  imports: [CommonModule, RouterModule, MarketingFrameComponent, MkSceneComponent, CkIconComponent],
  template: `
    <app-marketing-frame
      [locale]="locale"
      [platform]="platform"
      [navigation]="navigation"
      [alternatePath]="alternatePage.path"
      [ctaLabel]="page.primaryCtaLabel"
      [ctaPath]="page.primaryCtaPath"
    >
      <section class="mk-hero" id="main-content">
        <div class="mk-wrap mk-hero__grid">
          <div class="mk-hero__copy">
            <nav class="mk-crumbs" aria-label="Breadcrumb">
              <a [routerLink]="es ? '/' : '/en'">{{ es ? "Inicio" : "Home" }}</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{{ page.breadcrumbLabel }}</span>
            </nav>
            <p class="mk-eyebrow"><span class="mk-live" aria-hidden="true"></span>{{ page.heroEyebrow }}</p>
            <h1 class="mk-h1">{{ page.heroTitle }}</h1>
            <p class="mk-lede">{{ page.heroCopy }}</p>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--ink mk-btn--lg" href="#plans">{{ es ? "Ver planes" : "See plans" }} <ck-icon name="arrow" /></a>
              <a class="mk-btn mk-btn--glass mk-btn--lg" [routerLink]="page.primaryCtaPath">{{ page.primaryCtaLabel }}</a>
            </div>
            <ul class="mk-ticks">
              @for (badge of page.heroBadges; track badge) { <li><ck-icon name="check" /> {{ badge }}</li> }
            </ul>
          </div>
          <mk-scene kind="pricing" [locale]="locale" />
        </div>
      </section>

      <section class="mk-section" id="plans" aria-labelledby="plans-title">
        <div class="mk-wrap">
          <header class="mk-head mk-head--center">
            <p class="mk-eyebrow">{{ es ? "Planes" : "Plans" }}</p>
            <h2 class="mk-h2" id="plans-title">{{ es ? "Un precio que crece con tu operación" : "A price that grows with your operation" }}</h2>
            <p class="mk-body">{{ es ? "Precios mensuales. Todos los planes empiezan con una demo sobre tu contenido." : "Monthly prices. Every plan starts with a demo on your content." }}</p>
          </header>

          <div class="mk-tiers">
            @for (plan of plans; track plan.name) {
              <article class="mk-tier" [class.mk-tier--featured]="plan.featured">
                <header class="mk-tier__head">
                  <h3 class="mk-tier__name">{{ plan.name }}</h3>
                  @if (plan.featured) { <span class="mk-tier__tag">{{ es ? "Recomendado" : "Recommended" }}</span> }
                </header>
                <p class="mk-tier__price">
                  @if (plan.period) { <span class="mk-tier__from">{{ es ? "Desde" : "From" }}</span> }
                  <strong>{{ plan.price[locale] }}</strong>
                  @if (plan.period) { <span class="mk-tier__per">{{ es ? "/ mes" : "/ month" }}</span> }
                </p>
                <p class="mk-tier__pitch">{{ plan.pitch[locale] }}</p>
                <a class="mk-btn mk-btn--lg" [class.mk-btn--paper]="plan.featured" [class.mk-btn--ink]="!plan.featured" [routerLink]="page.primaryCtaPath">{{ plan.cta[locale] }}</a>
                <ul class="mk-tier__list">
                  @for (feature of plan.features; track feature.es) { <li><ck-icon name="check" />{{ feature[locale] }}</li> }
                </ul>
              </article>
            }
          </div>
        </div>
      </section>

      <section class="mk-section" aria-labelledby="compare-title">
        <div class="mk-wrap">
          <header class="mk-head">
            <p class="mk-eyebrow">{{ es ? "Comparativa" : "Comparison" }}</p>
            <h2 class="mk-h2" id="compare-title">{{ es ? "Qué incluye cada plan" : "What each plan includes" }}</h2>
          </header>
          <div class="mk-compare" tabindex="0" role="region" [attr.aria-label]="es ? 'Comparativa de planes' : 'Plan comparison'">
            <table>
              <thead>
                <tr>
                  <th scope="col">{{ es ? "Funcionalidad" : "Feature" }}</th>
                  @for (plan of plans; track plan.name) { <th scope="col" [class.is-featured]="plan.featured">{{ plan.name }}</th> }
                </tr>
              </thead>
              <tbody>
                @for (row of rows; track row.label.es) {
                  <tr>
                    <th scope="row">{{ row.label[locale] }}</th>
                    @for (cell of row.cells; track $index) {
                      <td [class.is-featured]="$index === 1">
                        @if (cell === true) {
                          <ck-icon name="check" /><span class="mk-sr">{{ es ? "Incluido" : "Included" }}</span>
                        } @else if (cell === false) {
                          <span class="mk-compare__no" aria-hidden="true">—</span><span class="mk-sr">{{ es ? "No incluido" : "Not included" }}</span>
                        } @else {
                          {{ textOf(cell) }}
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </section>

      @if (page.faqs?.length) {
        <section class="mk-section">
          <div class="mk-wrap mk-faq">
            <header class="mk-head">
              <p class="mk-eyebrow">FAQ</p>
              <h2 class="mk-h2">{{ es ? "Preguntas sobre precios" : "Pricing questions" }}</h2>
            </header>
            <div class="mk-faq__list">
              @for (item of page.faqs; track item.question; let first = $first) {
                <details class="mk-faq__item" [open]="first">
                  <summary><h3>{{ item.question }}</h3><ck-icon name="plus" /></summary>
                  <p>{{ item.answer }}</p>
                </details>
              }
            </div>
          </div>
        </section>
      }

      <section class="mk-section mk-section--last">
        <div class="mk-wrap">
          <div class="mk-ink mk-cta">
            <div>
              <p class="mk-eyebrow mk-eyebrow--ink">{{ page.ctaPanel.eyebrow }}</p>
              <h2 class="mk-h2">{{ page.ctaPanel.title }}</h2>
              <p class="mk-body">{{ page.ctaPanel.body }}</p>
            </div>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--paper mk-btn--lg" [routerLink]="page.ctaPanel.primaryPath">{{ page.ctaPanel.primaryLabel }} <ck-icon name="arrow" /></a>
              <a class="mk-btn mk-btn--ghost-ink mk-btn--lg" [routerLink]="page.ctaPanel.secondaryPath">{{ page.ctaPanel.secondaryLabel }}</a>
            </div>
          </div>
        </div>
      </section>
    </app-marketing-frame>
  `,
})
export class PricingPageComponent implements OnInit {
  locale: PublicLocale = "es";
  page!: PublicPageDefinition;
  alternatePage!: PublicPageDefinition;
  navigation: PublicPageDefinition[] = [];
  platform: PortalSettings = DEFAULT_PORTAL_SETTINGS;
  readonly plans = PLANS;
  readonly rows = ROWS;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PortalApiService,
    private readonly seo: SeoService
  ) {}

  get es(): boolean {
    return this.locale === "es";
  }

  textOf(cell: Cell): string {
    return typeof cell === "object" ? cell[this.locale] : "";
  }

  async ngOnInit(): Promise<void> {
    this.locale = (this.route.snapshot.data["locale"] as PublicLocale) ?? "es";
    this.page = getPublicPage("pricing", this.locale);
    this.alternatePage = getAlternatePublicPage(this.page, this.locale === "es" ? "en" : "es");
    this.navigation = getPublicNavigation(this.locale);

    try {
      const publicData: PlatformPublicResponse = await this.api.publicPlatform();
      this.platform = publicData.platform;
    } catch {
      this.platform = DEFAULT_PORTAL_SETTINGS;
    }

    this.seo.update(buildPageSeo(this.page, this.platform, this.platform.portalBaseUrl));
  }
}
