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

@Component({
  selector: "app-customers-page",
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
              <a [routerLink]="locale === 'es' ? '/' : '/en'">{{ locale === "es" ? "Inicio" : "Home" }}</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{{ page.breadcrumbLabel }}</span>
            </nav>
            <p class="mk-eyebrow"><span class="mk-live" aria-hidden="true"></span>{{ page.heroEyebrow }}</p>
            <h1 class="mk-h1">{{ page.heroTitle }}</h1>
            <p class="mk-lede">{{ page.heroCopy }}</p>
            <div class="mk-actions">
              <a class="mk-btn mk-btn--ink mk-btn--lg" [routerLink]="page.primaryCtaPath">{{ page.primaryCtaLabel }} <ck-icon name="arrow" /></a>
              <a class="mk-btn mk-btn--glass mk-btn--lg" [routerLink]="page.secondaryCtaPath">{{ page.secondaryCtaLabel }}</a>
            </div>
            <ul class="mk-ticks">
              @for (badge of page.heroBadges; track badge) { <li><ck-icon name="check" /> {{ badge }}</li> }
            </ul>
          </div>
          <mk-scene kind="outcomes" [locale]="locale" />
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

      <section class="mk-section">
        <div class="mk-wrap mk-statement">
          <div>
            <p class="mk-eyebrow">{{ locale === "es" ? "Punto de partida" : "Starting point" }}</p>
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

      <section class="mk-section" aria-labelledby="patterns-title">
        <div class="mk-wrap">
          <header class="mk-head">
            <p class="mk-eyebrow">{{ locale === "es" ? "Patrones" : "Patterns" }}</p>
            <h2 class="mk-h2" id="patterns-title">{{ locale === "es" ? "Tres formas de llevar Talkaris a producción" : "Three ways teams take Talkaris to production" }}</h2>
          </header>
          <div class="mk-cases">
            @for (section of patterns; track section.id; let i = $index) {
              <article class="mk-case" [attr.id]="section.id">
                <div class="mk-case__lead">
                  <span class="mk-case__n">{{ (i + 1).toString().padStart(2, "0") }}</span>
                  <p class="mk-eyebrow">{{ section.eyebrow }}</p>
                  <h3 class="mk-case__title">{{ section.title }}</h3>
                  <p class="mk-body">{{ section.intro }}</p>
                </div>
                <div class="mk-case__flow">
                  @if (section.cards[0]; as problem) {
                    <div class="mk-case__step">
                      <span class="mk-case__label">{{ problem.eyebrow }}</span>
                      <h4>{{ problem.title }}</h4>
                      <p>{{ problem.body }}</p>
                    </div>
                  }
                  <span class="mk-case__arrow" aria-hidden="true"><ck-icon name="arrow" /></span>
                  @if (section.cards[1]; as approach) {
                    <div class="mk-case__step mk-case__step--ink">
                      <span class="mk-case__label">{{ approach.eyebrow }}</span>
                      <h4>{{ approach.title }}</h4>
                      <p>{{ approach.body }}</p>
                      @if (approach.metric) { <span class="mk-chip">{{ approach.metric }}</span> }
                    </div>
                  }
                </div>
              </article>
            }
          </div>
        </div>
      </section>

      @if (industries; as section) {
        <section class="mk-section" [attr.id]="section.id">
          <div class="mk-wrap">
            <header class="mk-head">
              <p class="mk-eyebrow">{{ section.eyebrow }}</p>
              <h2 class="mk-h2">{{ section.title }}</h2>
              @if (section.intro) { <p class="mk-body">{{ section.intro }}</p> }
            </header>
            <ul class="mk-tiles">
              @for (card of section.cards; track card.title) {
                <li class="mk-tile">
                  <span class="mk-chip">{{ card.eyebrow }}</span>
                  <h3 class="mk-h3">{{ card.title }}</h3>
                  <p>{{ card.body }}</p>
                </li>
              }
            </ul>
          </div>
        </section>
      }

      @if (page.timeline?.length) {
        <section class="mk-section">
          <div class="mk-wrap">
            <header class="mk-head">
              <p class="mk-eyebrow">{{ locale === "es" ? "Proceso" : "Process" }}</p>
              <h2 class="mk-h2">{{ page.timelineTitle }}</h2>
              @if (page.timelineIntro) { <p class="mk-body">{{ page.timelineIntro }}</p> }
            </header>
            <ol class="mk-steps">
              @for (step of page.timeline; track step.step) {
                <li class="mk-step"><span class="mk-step__n">{{ step.step }}</span><h3 class="mk-h3">{{ step.title }}</h3><p>{{ step.body }}</p></li>
              }
            </ol>
          </div>
        </section>
      }

      @if (page.faqs?.length) {
        <section class="mk-section">
          <div class="mk-wrap mk-faq">
            <header class="mk-head">
              <p class="mk-eyebrow">FAQ</p>
              <h2 class="mk-h2">{{ locale === "es" ? "Preguntas frecuentes" : "Frequently asked questions" }}</h2>
            </header>
            <div class="mk-faq__list">
              @for (item of page.faqs; track item.question) {
                <details class="mk-faq__item">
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
export class CustomersPageComponent implements OnInit {
  locale: PublicLocale = "es";
  page!: PublicPageDefinition;
  alternatePage!: PublicPageDefinition;
  navigation: PublicPageDefinition[] = [];
  platform: PortalSettings = DEFAULT_PORTAL_SETTINGS;

  get patterns() {
    return this.page.sections.filter((section) => section.id.startsWith("pattern-"));
  }

  get industries() {
    return this.page.sections.find((section) => section.id === "industries") ?? null;
  }

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PortalApiService,
    private readonly seo: SeoService
  ) {}

  async ngOnInit(): Promise<void> {
    this.locale = (this.route.snapshot.data["locale"] as PublicLocale) ?? "es";
    this.page = getPublicPage("customers", this.locale);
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
