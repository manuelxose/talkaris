import { isPlatformBrowser } from "@angular/common";
import { Component, OnInit, PLATFORM_ID, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { DEFAULT_PORTAL_SETTINGS } from "../content/public-site";
import { PortalApiService } from "../core/portal-api.service";
import { SessionStore } from "../core/session.store";
import { InvitationDetails } from "../core/models";
import { CockpitStore } from "../cockpit/cockpit-store.service";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";
import { AuthAsideComponent } from "../shared/auth-aside.component";
import { SeoService } from "../services/seo.service";
import { buildNoIndexSeo } from "../services/seo-utils";

// M5.1: public landing for the emailed invitation link.
@Component({
  selector: "app-accept-invitation-page",
  standalone: true,
  imports: [FormsModule, RouterModule, CkIconComponent, AuthAsideComponent],
  template: `
    <div class="ck-surface--cockpit login-shell">
      <div class="login-panel">
        <a class="login-back" routerLink="/"><ck-icon name="back" />Volver a la web</a>

        <div class="login-brand">
          <a class="login-brand__logo" routerLink="/" aria-label="Talkaris, ir a la web">Talkaris</a>
          <span class="login-brand__tag">Invitación</span>
        </div>

        <div class="login-card login-card--auth">
          <div class="login-card__header">
            <h1>{{ details ? "Únete a " + details.tenantName : "Invitación al workspace" }}</h1>
            @if (details) {
              <p>Invitación para <strong>{{ details.email }}</strong> con el rol {{ details.role }}.</p>
            }
          </div>

          @if (errorMessage) {
            <div class="ck-alert ck-alert--danger" role="alert">{{ errorMessage }}</div>
          }

          @if (details) {
            @if (details.signedInAs && details.signedInAs.toLowerCase() !== details.email.toLowerCase()) {
              <p>Has iniciado sesión como {{ details.signedInAs }}. Cierra la sesión para aceptar con {{ details.email }}.</p>
              <button class="ck-btn ck-btn--primary ck-btn--fill" type="button" (click)="signOut()" [disabled]="loading">Cerrar sesión</button>
            } @else if (details.signedInAs) {
              <button class="ck-btn ck-btn--primary ck-btn--fill" type="button" (click)="accept()" [disabled]="loading">
                {{ loading ? "Aceptando..." : "Aceptar invitación" }}
              </button>
            } @else if (details.hasAccount) {
              <p>Ya tienes una cuenta con este email. Inicia sesión para aceptar la invitación.</p>
              <a class="ck-btn ck-btn--primary ck-btn--fill" routerLink="/login" [queryParams]="{ returnUrl: returnUrl }">Iniciar sesión</a>
            } @else {
              <form class="ck-form-stack auth-form" (ngSubmit)="accept()">
                <div class="ck-field">
                  <label class="ck-label" for="invite-password">Elige una contraseña (mínimo 8 caracteres)</label>
                  <input id="invite-password" class="ck-input" [(ngModel)]="password" name="password" type="password" minlength="8" required autocomplete="new-password" />
                </div>
                <button class="ck-btn ck-btn--primary ck-btn--fill" type="submit" [disabled]="loading || password.length < 8">
                  {{ loading ? "Creando cuenta..." : "Crear cuenta y aceptar" }}
                </button>
              </form>
            }
          } @else if (!errorMessage) {
            <p>Comprobando la invitación...</p>
          }

          <div class="login-card__footer">
            <a class="plain-link" routerLink="/login">Ir al login</a>
          </div>
        </div>
      </div>

      <app-auth-aside />
    </div>
  `,
})
export class AcceptInvitationPageComponent implements OnInit {
  token = "";
  password = "";
  details: InvitationDetails | null = null;
  loading = false;
  errorMessage = "";
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: PortalApiService,
    private readonly session: SessionStore,
    private readonly cockpit: CockpitStore,
    private readonly seo: SeoService
  ) {}

  get returnUrl(): string {
    return `/accept-invitation?token=${encodeURIComponent(this.token)}`;
  }

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get("token") || "";
    this.seo.update(
      buildNoIndexSeo("Workspace invitation", "Accept an invitation to a Talkaris workspace.", "/accept-invitation", "en",
        DEFAULT_PORTAL_SETTINGS, DEFAULT_PORTAL_SETTINGS.portalBaseUrl)
    );
    // The token is checked in the browser only, so server rendering never spends the per-IP limit.
    if (this.browser) void this.lookup();
  }

  private messageFor(error: unknown): string {
    const body = (error as { error?: { code?: string; state?: string } }).error;
    if (body?.code === "INVALID_INVITATION") {
      return body.state === "expired" ? "La invitación ha caducado. Pide al administrador que la reenvíe."
        : body.state === "revoked" ? "La invitación fue revocada."
        : body.state === "used" ? "Esta invitación ya se ha usado. Inicia sesión para entrar."
        : "El enlace de invitación no es válido.";
    }
    if (body?.code === "EMAIL_MISMATCH") return "Esta invitación es para otro email. Cierra la sesión e inicia con el email invitado.";
    if (body?.code === "LOGIN_REQUIRED") return "Ya existe una cuenta con este email. Inicia sesión para aceptar.";
    if (body?.code === "USER_DISABLED") return "La cuenta de este email está deshabilitada.";
    return "No se pudo completar la invitación. Inténtalo de nuevo.";
  }

  async lookup(): Promise<void> {
    this.errorMessage = "";
    this.details = null;
    try {
      this.details = await this.api.lookupInvitation(this.token);
    } catch (error) {
      this.errorMessage = this.messageFor(error);
    }
  }

  async signOut(): Promise<void> {
    this.loading = true;
    try {
      await this.session.logout();
      await this.lookup();
    } finally {
      this.loading = false;
    }
  }

  async accept(): Promise<void> {
    this.loading = true;
    this.errorMessage = "";
    try {
      const { user, tenantId } = await this.api.acceptInvitation(this.token, this.details?.signedInAs ? undefined : this.password);
      this.session.user.set(user);
      this.session.ready.set(true);
      this.cockpit.setActiveTenantId(tenantId);
      await this.router.navigate(["/app"]);
    } catch (error) {
      this.errorMessage = this.messageFor(error);
    } finally {
      this.loading = false;
    }
  }
}
