import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterModule } from "@angular/router";
import {
  DEFAULT_PORTAL_SETTINGS,
  getAlternatePublicPage,
  getPublicNavigation,
  getPublicPage,
  PublicLocale,
  PublicPageDefinition,
  PublicPageSection,
} from "../content/public-site";
import { PortalSettings, PlatformPublicResponse } from "../core/models";
import { PortalApiService } from "../core/portal-api.service";
import { SeoService } from "../services/seo.service";
import { buildPageSeo } from "../services/seo-utils";
import { MarketingFrameComponent } from "../shared/marketing-frame.component";
import { TestimonialStripComponent } from "../shared/testimonial-strip.component";
import { WidgetDemoComponent } from "../shared/widget-demo.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";

@Component({
  selector: "app-public-page",
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, MarketingFrameComponent, TestimonialStripComponent, WidgetDemoComponent, CkIconComponent],
  template: `
    <app-marketing-frame
      [locale]="locale"
      [platform]="platform"
      [navigation]="navigation"
      [alternatePath]="alternatePage.path"
      [ctaLabel]="page.primaryCtaLabel"
      [ctaPath]="page.primaryCtaPath"
      [hideStickyCta]="isHome"
    >
      <section class="mk-hero" [class.mk-hero--home]="isHome" id="main-content">
        <div class="mk-wrap mk-hero__grid">
          <div class="mk-hero__copy">
            @if (!isHome) {
              <nav class="mk-crumbs" aria-label="Breadcrumb">
                <a [routerLink]="locale === 'es' ? '/' : '/en'">{{ locale === "es" ? "Inicio" : "Home" }}</a>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{{ page.breadcrumbLabel }}</span>
              </nav>
            }
            <p class="mk-eyebrow"><span class="mk-live" aria-hidden="true"></span>{{ page.heroEyebrow }}</p>
            <h1 class="mk-h1">{{ page.heroTitle }}</h1>
            <p class="mk-lede">{{ page.heroCopy }}</p>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--ink mk-btn--lg" [routerLink]="page.primaryCtaPath">
                {{ page.primaryCtaLabel }} <ck-icon name="arrow" />
              </a>
              <a class="mk-btn mk-btn--glass mk-btn--lg" [routerLink]="page.secondaryCtaPath">{{ page.secondaryCtaLabel }}</a>
            </div>
            <p class="mk-hero__summary">{{ page.heroSummary }}</p>
            <ul class="mk-ticks">
              @for (badge of page.heroBadges; track badge) {
                <li><ck-icon name="check" /> {{ badge }}</li>
              }
            </ul>
          </div>

          @if (isHome) {
            <div class="mk-scene" role="img" [attr.aria-label]="scene.label">
              <div class="mk-browser">
                <div class="mk-browser__bar">
                  <span class="mk-browser__dots" aria-hidden="true"><i></i><i></i><i></i></span>
                  <span class="mk-browser__url">{{ scene.url }}</span>
                </div>
                <div class="mk-browser__page" aria-hidden="true">
                  <span class="mk-sk mk-sk--title"></span>
                  <span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span>
                  <span class="mk-sk mk-sk--block"></span>
                  <span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span>
                </div>

                <div class="mk-widget">
                  <div class="mk-widget__head">
                    <span class="mk-widget__avatar">T</span>
                    <span class="mk-widget__who">
                      <strong>{{ scene.assistant }}</strong>
                      <small><span class="mk-live mk-live--sm" aria-hidden="true"></span>{{ scene.online }}</small>
                    </span>
                  </div>
                  <div class="mk-widget__body">
                    <p class="mk-msg mk-msg--bot mk-msg--1">{{ scene.m1 }}</p>
                    <p class="mk-msg mk-msg--user mk-msg--2">{{ scene.m2 }}</p>
                    <div class="mk-msg mk-msg--bot mk-msg--3">
                      {{ scene.m3 }}
                      <span class="mk-sources">
                        <span class="mk-source">1 · {{ scene.s1 }}</span>
                        <span class="mk-source">2 · {{ scene.s2 }}</span>
                      </span>
                    </div>
                    <p class="mk-msg mk-msg--user mk-msg--4">{{ scene.m4 }}</p>
                    <span class="mk-typing mk-msg--5" aria-hidden="true"><i></i><i></i><i></i></span>
                  </div>
                  <div class="mk-widget__input" aria-hidden="true">
                    <span>{{ scene.placeholder }}</span>
                    <ck-icon name="send" />
                  </div>
                </div>
              </div>

              <div class="mk-scene__lead" aria-hidden="true">
                <span class="mk-scene__lead-icon"><ck-icon name="leads" /></span>
                <span><strong>{{ scene.leadTitle }}</strong><small>{{ scene.leadSub }}</small></span>
              </div>
            </div>
          } @else {
            <figure class="mk-hero__figure">
              <img [src]="page.heroImage" [alt]="page.heroImageAlt" width="1200" height="900" fetchpriority="high" />
            </figure>
          }
        </div>

        @if (page.heroStats?.length) {
          <div class="mk-wrap">
            <dl class="mk-stats">
              @for (stat of page.heroStats; track stat.label) {
                <div class="mk-stat">
                  <dt>{{ stat.label }}</dt>
                  <dd class="mk-stat__value">{{ stat.value }}</dd>
                  <dd class="mk-stat__detail">{{ stat.detail }}</dd>
                </div>
              }
            </dl>
          </div>
        }
      </section>

      @defer (hydrate on viewport) {
        <section class="mk-section">
          <div class="mk-wrap mk-statement">
            <div>
              <p class="mk-eyebrow">{{ locale === "es" ? "El problema" : "The problem" }}</p>
              <h2 class="mk-h2">{{ page.leadInTitle }}</h2>
              <p class="mk-body">{{ page.leadInBody }}</p>
            </div>
            <ol class="mk-proofs">
              @for (proof of page.leadInProofs; track proof; let i = $index) {
                <li><span class="mk-proofs__n">{{ (i + 1).toString().padStart(2, "0") }}</span><p>{{ proof }}</p></li>
              }
            </ol>
          </div>
        </section>

        @for (section of page.sections; track section.id) {
          @if (isHome && section.id === "pricing-teaser") {
            <app-testimonial-strip [locale]="locale"></app-testimonial-strip>
          }

          <section class="mk-section" [attr.id]="section.id" [attr.aria-labelledby]="section.id + '-title'">
            <div class="mk-wrap">
              <header class="mk-head">
                <p class="mk-eyebrow">{{ section.eyebrow }}</p>
                <h2 class="mk-h2" [attr.id]="section.id + '-title'">{{ section.title }}</h2>
                @if (section.intro) { <p class="mk-body">{{ section.intro }}</p> }
              </header>

              @switch (sectionKind(section)) {
                @case ("logos") {
                  <ul class="mk-logos">
                    @for (card of section.cards; track card.title) { <li>{{ card.title }}</li> }
                  </ul>
                }
                @case ("quotes") {
                  <div class="mk-grid mk-grid--3">
                    @for (card of section.cards; track card.body) {
                      <figure class="mk-card mk-quote">
                        <blockquote>{{ card.body }}</blockquote>
                        <figcaption><strong>{{ card.authorName }}</strong><span>{{ card.authorRole }} · {{ card.authorCompany }}</span></figcaption>
                      </figure>
                    }
                  </div>
                }
                @case ("compare") {
                  <div class="mk-grid mk-grid--compare">
                    @for (card of section.cards; track card.title) {
                      <article class="mk-card">
                        <p class="mk-card__eyebrow">{{ card.eyebrow }}</p>
                        <h3 class="mk-h3">{{ card.title }}</h3>
                        <p>{{ card.body }}</p>
                        @if (card.bullets?.length) {
                          <ul class="mk-list">@for (b of card.bullets; track b) { <li><ck-icon name="check" />{{ b }}</li> }</ul>
                        }
                      </article>
                    }
                  </div>
                }
                @default {
                  <div class="mk-bento" [class.mk-bento--media]="!!section.image" [ngClass]="'mk-bento--' + (section.layout || 'three-up')">
                    @if (section.image) {
                      <figure class="mk-card mk-bento__media">
                        <img [src]="section.image" [alt]="section.imageAlt || section.title" loading="lazy" width="960" height="720" />
                      </figure>
                    }
                    @for (card of section.cards; track card.title; let i = $index) {
                      <article class="mk-card">
                        <div class="mk-card__top">
                          @if (section.type === "numbered") {
                            <span class="mk-card__num">{{ (i + 1).toString().padStart(2, "0") }}</span>
                          } @else if (card.eyebrow) {
                            <p class="mk-card__eyebrow">{{ card.eyebrow }}</p>
                          }
                          @if (card.metric) { <span class="mk-chip">{{ card.metric }}</span> }
                        </div>
                        <h3 class="mk-h3">{{ card.title }}</h3>
                        <p>{{ card.body }}</p>
                        @if (card.bullets?.length) {
                          <ul class="mk-list">@for (b of card.bullets; track b) { <li><ck-icon name="check" />{{ b }}</li> }</ul>
                        }
                      </article>
                    }
                  </div>
                }
              }
            </div>
          </section>
        }

        @if (isHome) {
          <section class="mk-section" id="demo">
            <div class="mk-wrap">
              <div class="mk-ink mk-demo">
                <div class="mk-demo__copy">
                  <p class="mk-eyebrow mk-eyebrow--ink">{{ locale === "es" ? "Demo rápida" : "Quick demo" }}</p>
                  <h2 class="mk-h2">{{ locale === "es" ? "Prueba un chatbot con IA entrenado con tu web" : "Try an AI chatbot trained on your website" }}</h2>
                  <p class="mk-body">{{ locale === "es" ? "Déjanos tu email y tu empresa. Sin permanencia y sin compromiso: si encaja, puedes estar en producción en 48 horas." : "Leave your email and company. No lock-in and no commitment: if it fits, you can be live in 48 hours." }}</p>
                </div>
                <div class="mk-demo__form">
                  @if (inlineDemoSuccess) {
                    <p class="mk-note mk-note--ok" role="status">{{ locale === "es" ? "Solicitud enviada. Te escribiremos en breve." : "Request sent. We will write to you shortly." }}</p>
                  } @else {
                    @if (inlineDemoError) {
                      <p class="mk-note mk-note--err" role="alert">{{ locale === "es" ? "No se pudo enviar. Inténtalo de nuevo." : "Could not send. Please try again." }}</p>
                    }
                    <form class="mk-form" (ngSubmit)="submitInlineDemo()">
                      <label class="mk-field">
                        <span>{{ locale === "es" ? "Email de trabajo" : "Work email" }}</span>
                        <input class="ck-input" [(ngModel)]="inlineDemoForm.email" name="inline-email" type="email" autocomplete="email" required
                               [placeholder]="locale === 'es' ? 'tu@empresa.com' : 'you@company.com'" />
                      </label>
                      <label class="mk-field">
                        <span>{{ locale === "es" ? "Empresa" : "Company" }}</span>
                        <input class="ck-input" [(ngModel)]="inlineDemoForm.company" name="inline-company" autocomplete="organization" required
                               [placeholder]="locale === 'es' ? 'Nombre de la empresa' : 'Company name'" />
                      </label>
                      <button class="mk-btn mk-btn--paper mk-btn--lg" type="submit" [disabled]="inlineDemoSubmitting">
                        {{ inlineDemoSubmitting ? (locale === "es" ? "Enviando…" : "Sending…") : (locale === "es" ? "Solicitar demo" : "Request demo") }}
                      </button>
                    </form>
                  }
                </div>
              </div>
            </div>
            <app-widget-demo
              [siteKey]="platform.demoSiteKey || DEFAULT_PORTAL_SETTINGS.demoSiteKey"
              [apiBase]="platform.apiBaseUrl || DEFAULT_PORTAL_SETTINGS.apiBaseUrl"
              [widgetBaseUrl]="platform.widgetBaseUrl || DEFAULT_PORTAL_SETTINGS.widgetBaseUrl"
            ></app-widget-demo>
          </section>
        }

        @if (page.timeline?.length) {
          <section class="mk-section">
            <div class="mk-wrap">
              <header class="mk-head">
                <p class="mk-eyebrow">{{ locale === "es" ? "Implantación" : "Deployment" }}</p>
                <h2 class="mk-h2">{{ page.timelineTitle }}</h2>
                @if (page.timelineIntro) { <p class="mk-body">{{ page.timelineIntro }}</p> }
              </header>
              <ol class="mk-steps">
                @for (step of page.timeline; track step.step) {
                  <li class="mk-step">
                    <span class="mk-step__n">{{ step.step }}</span>
                    <h3 class="mk-h3">{{ step.title }}</h3>
                    <p>{{ step.body }}</p>
                  </li>
                }
              </ol>
            </div>
          </section>
        }

        @if (page.faqs?.length) {
          <section class="mk-section" id="faq">
            <div class="mk-wrap mk-faq">
              <header class="mk-head">
                <p class="mk-eyebrow">FAQ</p>
                <h2 class="mk-h2">{{ locale === "es" ? "Preguntas frecuentes sobre el chatbot con IA" : "Frequently asked questions about the AI chatbot" }}</h2>
                <p class="mk-body">{{ locale === "es" ? "Instalación, precios, modelos de IA y operación." : "Installation, pricing, AI models and operations." }}</p>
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
      }
    </app-marketing-frame>
  `})
export class PublicPageComponent implements OnInit {
  locale: PublicLocale = "es";
  page!: PublicPageDefinition;
  alternatePage!: PublicPageDefinition;
  navigation: PublicPageDefinition[] = [];
  platform: PortalSettings = DEFAULT_PORTAL_SETTINGS;
  publicData: PlatformPublicResponse | null = null;

  inlineDemoForm = { email: "", company: "" };
  inlineDemoSubmitting = false;
  inlineDemoSuccess = false;
  inlineDemoError = false;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PortalApiService,
    private readonly seo: SeoService
  ) {}

  async ngOnInit(): Promise<void> {
    const locale = this.route.snapshot.data["locale"] as PublicLocale;
    const pageKey = this.route.snapshot.data["pageKey"] as string;
    this.locale = locale;
    this.page = getPublicPage(pageKey as import("../content/public-site").PublicPageKey, locale);
    this.alternatePage = getAlternatePublicPage(this.page, locale === "es" ? "en" : "es");
    this.navigation = getPublicNavigation(locale);
    this.applySeo();

    try {
      this.publicData = await this.api.publicPlatform();
      this.platform = this.publicData.platform;
    } catch {
      this.platform = DEFAULT_PORTAL_SETTINGS;
    }

    this.applySeo();
  }

  readonly DEFAULT_PORTAL_SETTINGS = DEFAULT_PORTAL_SETTINGS;

  get isHome(): boolean {
    return this.page.key === "home";
  }

  /** Copy for the hero product scene; plausible but clearly illustrative. */
  get scene() {
    return this.locale === "es"
      ? {
          label: "Ejemplo de conversación con el chatbot de Talkaris en la web de una empresa, con respuestas que citan sus fuentes",
          url: "tuempresa.com/precios",
          assistant: "Asistente de Tuempresa",
          online: "En línea",
          m1: "Hola, soy el asistente de Tuempresa. ¿En qué te ayudo?",
          m2: "¿El plan Growth incluye integración con nuestro CRM?",
          m3: "Growth incluye API y handover humano. La integración con CRM está en Enterprise.",
          s1: "Precios",
          s2: "Integraciones",
          m4: "Vale, quiero hablar con ventas",
          placeholder: "Escribe tu pregunta",
          leadTitle: "Lead cualificado",
          leadSub: "Demo solicitada · Growth",
        }
      : {
          label: "Example conversation with the Talkaris chatbot on a company website, with answers that cite their sources",
          url: "yourcompany.com/pricing",
          assistant: "Yourcompany assistant",
          online: "Online",
          m1: "Hi, I am the Yourcompany assistant. How can I help?",
          m2: "Does the Growth plan include a CRM integration?",
          m3: "Growth includes the API and human handover. CRM integrations come with Enterprise.",
          s1: "Pricing",
          s2: "Integrations",
          m4: "OK, I would like to talk to sales",
          placeholder: "Type your question",
          leadTitle: "Qualified lead",
          leadSub: "Demo requested · Growth",
        };
  }

  sectionKind(section: PublicPageSection): "logos" | "quotes" | "compare" | "cards" {
    if (section.type === "logos") return "logos";
    if (section.type === "testimonials") return "quotes";
    if (section.type === "comparison" || (section.layout === "two-up" && section.cards.length === 2 && section.cards.some((c) => c.bullets?.length))) return "compare";
    return "cards";
  }

  async submitInlineDemo(): Promise<void> {
    if (!this.inlineDemoForm.email || !this.inlineDemoForm.company) return;
    this.inlineDemoSubmitting = true;
    this.inlineDemoError = false;
    try {
      await this.api.submitAccessRequest({
        name: "",
        email: this.inlineDemoForm.email,
        company: this.inlineDemoForm.company,
        phone: "",
        requestedTenantName: this.inlineDemoForm.company,
        message: "",
      });
      this.inlineDemoSuccess = true;
    } catch {
      this.inlineDemoError = true;
    } finally {
      this.inlineDemoSubmitting = false;
    }
  }

  private applySeo(): void {
    this.seo.update(buildPageSeo(this.page, this.platform, this.platform.portalBaseUrl));
  }
}
