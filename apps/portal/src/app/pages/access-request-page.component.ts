import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterModule } from "@angular/router";
import { DEFAULT_PORTAL_SETTINGS, getPublicNavigation, PublicLocale } from "../content/public-site";
import { PortalApiService } from "../core/portal-api.service";
import { buildNoIndexSeo } from "../services/seo-utils";
import { SeoService } from "../services/seo.service";
import { MarketingFrameComponent } from "../shared/marketing-frame.component";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";

@Component({
  selector: "app-access-request-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MarketingFrameComponent, CkIconComponent],
  template: `
    <app-marketing-frame
      [locale]="locale"
      [platform]="platform"
      [navigation]="navigation"
      [alternatePath]="copy.alternatePath"
      [ctaLabel]="copy.ctaLabel"
      [ctaPath]="copy.path"
    >
      <section class="mk-hero mk-demo-page" id="main-content">
        <div class="mk-wrap mk-demo-page__grid">
          <div class="mk-demo-page__copy">
            <nav class="mk-crumbs" aria-label="Breadcrumb">
              <a [routerLink]="locale === 'es' ? '/' : '/en'">{{ locale === "es" ? "Inicio" : "Home" }}</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{{ copy.eyebrow }}</span>
            </nav>
            <p class="mk-eyebrow"><span class="mk-live" aria-hidden="true"></span>{{ copy.eyebrow }}</p>
            <h1 class="mk-h1">{{ copy.title }}</h1>
            <p class="mk-lede">{{ copy.summary }}</p>

            <div class="mk-demo-page__block">
              <h2 class="mk-demo-page__label">{{ copy.includesTitle }}</h2>
              <ul class="mk-demo-page__ticks">
                @for (item of copy.includesItems; track item) { <li><ck-icon name="check" />{{ item }}</li> }
              </ul>
            </div>

            <div class="mk-demo-page__block">
              <h2 class="mk-demo-page__label">{{ copy.processTitle }}</h2>
              <ol class="mk-demo-page__steps">
                @for (step of copy.steps; track step.step) {
                  <li><span>{{ step.step }}</span><div><h3>{{ step.title }}</h3><p>{{ step.body }}</p></div></li>
                }
              </ol>
            </div>
          </div>

          <div class="mk-demo-page__panel">
            <header>
              <h2 class="mk-h3">{{ copy.formTitle }}</h2>
              <p>{{ copy.formSummary }}</p>
            </header>

            @if (successMessage) { <div class="ck-alert ck-alert--success" role="status">{{ successMessage }}</div> }
            @if (errorMessage) { <div class="ck-alert ck-alert--danger" role="alert">{{ errorMessage }}</div> }

            <form class="mk-demo-page__form" (ngSubmit)="submit()">
              <div class="mk-demo-page__row">
                <div class="mk-demo-page__field">
                  <label for="access-name">{{ copy.nameLabel }}</label>
                  <input id="access-name" class="ck-input" [(ngModel)]="form.name" name="name" required autocomplete="name" />
                </div>
                <div class="mk-demo-page__field">
                  <label for="access-company">{{ copy.companyLabel }}</label>
                  <input id="access-company" class="ck-input" [(ngModel)]="form.company" name="company" required autocomplete="organization" />
                </div>
              </div>
              <div class="mk-demo-page__row">
                <div class="mk-demo-page__field">
                  <label for="access-email">{{ copy.emailLabel }}</label>
                  <input id="access-email" class="ck-input" [(ngModel)]="form.email" name="email" type="email" required autocomplete="email" />
                </div>
                <div class="mk-demo-page__field">
                  <label for="access-phone">{{ copy.phoneLabel }} <span>{{ copy.optional }}</span></label>
                  <input id="access-phone" class="ck-input" [(ngModel)]="form.phone" name="phone" type="tel" autocomplete="tel" />
                </div>
              </div>
              <div class="mk-demo-page__field">
                <label for="access-tenant">{{ copy.tenantLabel }} <span>{{ copy.optional }}</span></label>
                <input id="access-tenant" class="ck-input" [(ngModel)]="form.requestedTenantName" name="requestedTenantName" />
              </div>
              <div class="mk-demo-page__field">
                <label for="access-context">{{ copy.contextLabel }}</label>
                <textarea id="access-context" class="ck-textarea" [(ngModel)]="form.message" name="message" rows="5"></textarea>
              </div>
              <button class="mk-btn mk-btn--ink mk-btn--lg" type="submit" [disabled]="submitting">
                {{ submitting ? copy.submitting : copy.submit }}
                @if (!submitting) { <ck-icon name="arrow" /> }
              </button>
              <p class="mk-demo-page__note">{{ copy.note }}</p>
            </form>
          </div>
        </div>
      </section>
    </app-marketing-frame>
  `,
})
export class AccessRequestPageComponent implements OnInit {
  locale: PublicLocale = "es";
  navigation = getPublicNavigation("es");
  platform = DEFAULT_PORTAL_SETTINGS;
  submitting = false;
  successMessage = "";
  errorMessage = "";
  copy: AccessRequestCopy = ACCESS_REQUEST_COPY.es;
  form = {
    name: "",
    company: "",
    email: "",
    phone: "",
    requestedTenantName: "",
    message: "",
  };

  constructor(
    private readonly api: PortalApiService,
    private readonly route: ActivatedRoute,
    private readonly seo: SeoService
  ) {}

  ngOnInit(): void {
    this.locale = (this.route.snapshot.data["locale"] as PublicLocale | undefined) ?? "es";
    this.copy = ACCESS_REQUEST_COPY[this.locale];
    this.navigation = getPublicNavigation(this.locale);
    this.seo.update(
      buildNoIndexSeo(
        this.copy.seoTitle,
        this.copy.seoDescription,
        this.copy.path,
        this.locale,
        DEFAULT_PORTAL_SETTINGS,
        DEFAULT_PORTAL_SETTINGS.portalBaseUrl
      )
    );
  }

  async submit(): Promise<void> {
    this.submitting = true;
    this.successMessage = "";
    this.errorMessage = "";

    try {
      await this.api.submitAccessRequest({
        ...this.form,
        requestedTenantName: this.form.requestedTenantName || this.form.company,
      });
      this.successMessage = this.copy.successMessage;
      this.form = {
        name: "",
        company: "",
        email: "",
        phone: "",
        requestedTenantName: "",
        message: "",
      };
    } catch {
      this.errorMessage = this.copy.errorMessage;
    } finally {
      this.submitting = false;
    }
  }
}

type AccessRequestCopy = {
  eyebrow: string;
  title: string;
  summary: string;
  includesTitle: string;
  includesItems: string[];
  processTitle: string;
  formTitle: string;
  formSummary: string;
  nameLabel: string;
  companyLabel: string;
  emailLabel: string;
  phoneLabel: string;
  tenantLabel: string;
  contextLabel: string;
  note: string;
  submit: string;
  submitting: string;
  successMessage: string;
  errorMessage: string;
  seoTitle: string;
  seoDescription: string;
  path: string;
  alternatePath: string;
  ctaLabel: string;
  optional: string;
  steps: Array<{ step: string; title: string; body: string }>;
};

const ACCESS_REQUEST_COPY: Record<PublicLocale, AccessRequestCopy> = {
  es: {
    eyebrow: "Solicitud de demo",
    title: "Una demo de Talkaris sobre tu caso, no una llamada genérica",
    summary:
      "Cuéntanos qué superficie quieres activar y qué necesitas resolver. La revisión está pensada para evaluar encaje real entre experiencia, contenido y operación.",
    processTitle: "Qué pasa después",
    formTitle: "Pídenos la demo",
    optional: "(opcional)",
    formSummary:
      "Con unos pocos datos podemos enfocar la conversación hacia el caso de uso, la integración y el nivel de gobierno que necesitas.",
    nameLabel: "Nombre",
    companyLabel: "Empresa",
    emailLabel: "Email corporativo",
    phoneLabel: "Teléfono",
    tenantLabel: "Producto, equipo o área a activar",
    contextLabel: "¿Qué quieres resolver con Talkaris?",
    note: "Usaremos esta información solo para preparar la demo y evaluar el encaje operativo.",
    submit: "Solicitar demo",
    submitting: "Enviando solicitud…",
    successMessage: "Solicitud enviada. Revisaremos el caso y te contactaremos con el siguiente paso.",
    errorMessage: "No se pudo registrar la solicitud. Revisa los datos e inténtalo de nuevo.",
    seoTitle: "Solicitar demo de Talkaris",
    seoDescription: "Página de solicitud de demo de Talkaris para revisar encaje, integración y caso de uso.",
    path: "/solicitar-demo",
    alternatePath: "/en/request-demo",
    ctaLabel: "Solicitar demo",
    includesTitle: "Qué incluye la demo",
    includesItems: [
      "Review de tu caso de uso concreto (30 min)",
      "Demo en vivo del widget en tu tipo de web",
      "Revisión de encaje técnico con tu stack",
      "Estimación de tiempo hasta producción",
      "Acceso a entorno de pruebas si hay fit",
      "Sin compromiso ni permanencia",
    ],
    steps: [
      {
        step: "01",
        title: "Leemos tu contexto",
        body: "Revisamos superficie, caso de uso y nivel de urgencia antes de la llamada.",
      },
      {
        step: "02",
        title: "Mostramos el producto sobre tu caso",
        body: "La demo se centra en el tipo de implantación que tendría más sentido para ti.",
      },
      {
        step: "03",
        title: "Aterrizamos siguiente paso",
        body: "Definimos si conviene avanzar y con qué alcance operativo inicial.",
      },
    ],
  },
  en: {
    eyebrow: "Demo request",
    title: "A Talkaris demo on your case, not a generic sales call",
    summary:
      "Tell us which surface you want to activate and what problem you need to solve. The review is designed to evaluate real fit across experience, content and operations.",
    processTitle: "What happens next",
    formTitle: "Request your demo",
    optional: "(optional)",
    formSummary:
      "With a few details we can focus the review on the use case, integration surface and governance level you actually need.",
    nameLabel: "Name",
    companyLabel: "Company",
    emailLabel: "Work email",
    phoneLabel: "Phone",
    tenantLabel: "Product, team or area to activate",
    contextLabel: "What do you want to solve with Talkaris?",
    note: "We will use this information only to prepare the demo and review operational fit.",
    submit: "Request demo",
    submitting: "Submitting request…",
    successMessage: "Request sent. We will review the case and contact you with the next step.",
    errorMessage: "The request could not be submitted. Review the details and try again.",
    seoTitle: "Request a Talkaris demo",
    seoDescription: "Talkaris demo request page to review fit, integration and use case.",
    path: "/en/request-demo",
    alternatePath: "/solicitar-demo",
    ctaLabel: "Request demo",
    includesTitle: "What the demo includes",
    includesItems: [
      "Review of your specific use case (30 min)",
      "Live widget demo on your type of website",
      "Technical fit review with your stack",
      "Estimated time to production",
      "Access to test environment if there is fit",
      "No commitment or lock-in",
    ],
    steps: [
      {
        step: "01",
        title: "We read your context",
        body: "We review the surface, use case and urgency before the call.",
      },
      {
        step: "02",
        title: "We show the product against your scenario",
        body: "The demo is focused on the implementation pattern that makes the most sense for you.",
      },
      {
        step: "03",
        title: "We define the next step",
        body: "We decide whether it makes sense to move forward and with what initial operational scope.",
      },
    ],
  },
};
