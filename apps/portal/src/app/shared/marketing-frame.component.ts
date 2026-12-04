import { CommonModule, DOCUMENT } from "@angular/common";
import { Component, HostListener, Inject, Input, OnInit } from "@angular/core";
import { RouterModule } from "@angular/router";
import { PublicLocale, PublicPageDefinition } from "../content/public-site";
import { PortalSettings } from "../core/models";
import { LogoBarComponent } from "./logo-bar.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";

const NAV_ORDER = ["features", "integrations", "use-cases", "customers", "pricing", "blog"];

@Component({
  selector: "app-marketing-frame",
  standalone: true,
  imports: [CommonModule, RouterModule, LogoBarComponent, CkIconComponent],
  template: `
    <a class="skip-link" href="#main-content">
      {{ locale === "es" ? "Saltar al contenido" : "Skip to content" }}
    </a>

    <div class="ck-surface--marketing marketing-shell">
      <header class="mk-header" [class.is-scrolled]="scrolled">
        <div class="mk-header__bar">
          <a class="mk-brand" [routerLink]="locale === 'es' ? '/' : '/en'" [attr.aria-label]="platform.brandName + (locale === 'es' ? ', inicio' : ', home')">
            <span class="mk-brand__mark" aria-hidden="true">T</span>
            <span class="mk-brand__name">{{ platform.brandName }}</span>
          </a>

          <nav class="mk-nav" id="marketing-navigation" [class.is-open]="menuOpen" aria-label="Primary">
            <div class="mk-nav__links">
              @for (item of navLinks; track item.key) {
                <a class="mk-nav__link" [routerLink]="item.path" routerLinkActive="is-active" (click)="menuOpen = false">{{ item.navLabel }}</a>
              }
            </div>
            <div class="mk-nav__end">
              <a class="mk-nav__link mk-nav__link--quiet" [routerLink]="alternatePath" (click)="menuOpen = false"
                 [attr.aria-label]="locale === 'es' ? 'View in English' : 'Ver en español'" [attr.hreflang]="locale === 'es' ? 'en' : 'es'">
                {{ locale === "es" ? "EN" : "ES" }}
              </a>
              <span class="mk-nav__sep" aria-hidden="true"></span>
              <a class="mk-nav__link mk-nav__link--quiet" routerLink="/login" (click)="menuOpen = false">{{ locale === "es" ? "Acceder" : "Sign in" }}</a>
              <a class="mk-btn mk-btn--ink" [routerLink]="ctaPath" (click)="menuOpen = false">{{ ctaLabel }}</a>
            </div>
          </nav>

          <button type="button" class="mk-menu" (click)="menuOpen = !menuOpen"
                  [attr.aria-expanded]="menuOpen" aria-controls="marketing-navigation"
                  [attr.aria-label]="menuOpen ? (locale === 'es' ? 'Cerrar menú' : 'Close menu') : (locale === 'es' ? 'Abrir menú' : 'Open menu')">
            <ck-icon [name]="menuOpen ? 'close' : 'menu'" />
          </button>
        </div>
      </header>

      <main>
        <ng-content />
      </main>

      <app-logo-bar [locale]="locale"></app-logo-bar>

      <footer class="mk-footer">
        <div class="mk-wrap mk-footer__grid">
          <div class="mk-footer__brand">
            <a class="mk-brand" [routerLink]="locale === 'es' ? '/' : '/en'">
              <span class="mk-brand__mark" aria-hidden="true">T</span>
              <span class="mk-brand__name">{{ platform.brandName }}</span>
            </a>
            <p class="mk-footer__tagline">{{ footerTagline }}</p>
            <p class="mk-footer__summary">{{ footerSummary }}</p>
          </div>

          <nav class="mk-footer__cols" [attr.aria-label]="locale === 'es' ? 'Pie de página' : 'Footer'">
            <div>
              <h2>{{ locale === "es" ? "Producto" : "Product" }}</h2>
              <a [routerLink]="locale === 'es' ? '/funcionalidades' : '/en/features'">{{ locale === "es" ? "Funcionalidades del chatbot" : "Chatbot features" }}</a>
              <a [routerLink]="locale === 'es' ? '/integraciones' : '/en/integrations'">{{ locale === "es" ? "Integraciones" : "Integrations" }}</a>
              <a [routerLink]="locale === 'es' ? '/casos-de-uso' : '/en/use-cases'">{{ locale === "es" ? "Casos de uso" : "Use cases" }}</a>
              <a [routerLink]="locale === 'es' ? '/precios' : '/en/pricing'">{{ locale === "es" ? "Precios" : "Pricing" }}</a>
              <a [routerLink]="locale === 'es' ? '/clientes' : '/en/customers'">{{ locale === "es" ? "Clientes" : "Customers" }}</a>
            </div>
            <div>
              <h2>{{ locale === "es" ? "Recursos" : "Resources" }}</h2>
              <a [routerLink]="locale === 'es' ? '/blog' : '/en/blog'">Blog</a>
              <a [routerLink]="locale === 'es' ? '/faq' : '/en/faq'">{{ locale === "es" ? "Preguntas frecuentes" : "FAQ" }}</a>
              <a [routerLink]="ctaPath">{{ ctaLabel }}</a>
            </div>
            <div>
              <h2>{{ locale === "es" ? "Empresa" : "Company" }}</h2>
              <a [routerLink]="locale === 'es' ? '/privacidad' : '/en/privacy'">{{ locale === "es" ? "Política de privacidad" : "Privacy policy" }}</a>
              <a [routerLink]="locale === 'es' ? '/terminos' : '/en/terms'">{{ locale === "es" ? "Términos de uso" : "Terms of use" }}</a>
              <a routerLink="/login">{{ locale === "es" ? "Acceso al portal" : "Portal access" }}</a>
            </div>
            <div>
              <h2>{{ locale === "es" ? "Contacto" : "Contact" }}</h2>
              <a [href]="'mailto:' + platform.contactEmail">{{ platform.contactEmail }}</a>
              <a [href]="'mailto:' + platform.supportEmail">{{ locale === "es" ? "Soporte" : "Support" }}</a>
            </div>
          </nav>
        </div>

        <div class="mk-wrap mk-footer__legal">
          <span>© {{ year }} {{ platform.legalName || platform.brandName }}</span>
          <span>{{ locale === "es" ? "Chatbot con IA para webs, SaaS y soporte" : "AI chatbot for websites, SaaS and support" }}</span>
        </div>
      </footer>

      @if (!hideStickyCta && !stickyDismissed) {
        <div class="mk-sticky" [class.is-visible]="showStickyCta" role="complementary" [attr.aria-label]="locale === 'es' ? 'Solicitar demo' : 'Request demo'">
          <span>{{ locale === "es" ? "¿Quieres ver Talkaris con tu contenido?" : "Want to see Talkaris with your content?" }}</span>
          <a class="mk-btn mk-btn--ink mk-btn--sm" [routerLink]="ctaPath">{{ ctaLabel }}</a>
          <button class="mk-sticky__close" type="button" (click)="dismissStickyCta()" [attr.aria-label]="locale === 'es' ? 'Cerrar' : 'Close'">
            <ck-icon name="close" />
          </button>
        </div>
      }
    </div>
  `})
export class MarketingFrameComponent implements OnInit {
  @Input({ required: true }) locale: PublicLocale = "es";
  @Input({ required: true }) platform!: PortalSettings;
  @Input({ required: true }) navigation: PublicPageDefinition[] = [];
  @Input({ required: true }) alternatePath = "";
  @Input({ required: true }) ctaLabel = "";
  @Input({ required: true }) ctaPath = "";
  @Input() hideStickyCta = false;

  menuOpen = false;
  showStickyCta = false;
  scrolled = false;
  stickyDismissed = false;
  year = new Date().getFullYear();

  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  /** Product first, then proof, price and resources. FAQ lives in the footer. */
  get navLinks(): PublicPageDefinition[] {
    return NAV_ORDER.map((key) => this.navigation.find((item) => item.key === key)).filter(
      (item): item is PublicPageDefinition => !!item
    );
  }

  get footerTagline(): string {
    return this.locale === "es"
      ? "Infraestructura de IA conversacional para webs, productos y operaciones de soporte."
      : this.platform.tagline || "Conversational AI infrastructure for websites, products and support operations.";
  }

  get footerSummary(): string {
    return this.locale === "es"
      ? "Talkaris centraliza demo pública, widget embebible, ingesta de conocimiento, operación de tenants y gobierno global en una sola plataforma."
      : this.platform.summary ||
          "Talkaris centralises public demo, embeddable widget, knowledge ingestion, tenant operations and global governance in one platform.";
  }

  ngOnInit(): void {
    if (typeof sessionStorage !== "undefined") {
      this.stickyDismissed = sessionStorage.getItem("sticky-cta-dismissed") === "1";
    }
  }

  @HostListener("document:keydown.escape")
  onEscape(): void {
    this.menuOpen = false;
  }

  @HostListener("window:scroll")
  onScroll(): void {
    if (typeof window === "undefined") return;
    this.scrolled = window.scrollY > 8;
    if (this.stickyDismissed || this.hideStickyCta) return;
    this.showStickyCta = window.scrollY > 600;
  }

  dismissStickyCta(): void {
    this.stickyDismissed = true;
    this.showStickyCta = false;
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("sticky-cta-dismissed", "1");
    }
  }
}
