import { ChangeDetectionStrategy, Component } from "@angular/core";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";
import { MkSceneComponent } from "./mk-scene.component";

/**
 * Right-hand panel of the sign-in and reset-password pages: the product dashboard scene
 * with live moments layered on top. Data is illustrative, never a claim.
 */
@Component({
  selector: "app-auth-aside",
  standalone: true,
  imports: [MkSceneComponent, CkIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "login-aside", "aria-hidden": "true" },
  template: `
    <div class="auth-aside">
      <div class="auth-aside__copy">
        <p class="auth-aside__eyebrow"><span class="mk-live mk-live--sm"></span>Portal de Talkaris</p>
        <h2>Conversaciones, fuentes y leads de cada proyecto en un solo panel</h2>
      </div>

      <div class="auth-stage">
        <mk-scene class="auth-stage__dash" kind="platform" locale="es" />

        <div class="auth-float auth-float--notify">
          <span class="auth-float__icon"><ck-icon name="inbox" /></span>
          <span><strong>Solicitud de contacto</strong><small>Ana, de soporte, responde por email</small></span>
        </div>

        <div class="auth-float auth-float--chat">
          <p class="auth-chat auth-chat--user">¿Puedo cambiar de plan a mitad de mes?</p>
          <p class="auth-chat auth-chat--bot">Sí. El cambio se aplica al momento y se prorratea en la siguiente factura.</p>
          <span class="auth-chat__src">Fuente · Precios</span>
        </div>

        <div class="auth-float auth-float--ingest">
          <span class="auth-float__row"><ck-icon name="refresh" /><strong>Reindexando</strong><small>tuempresa.com/precios</small></span>
          <span class="auth-progress"><i></i></span>
        </div>
      </div>

      <div class="auth-ticker">
        <span class="mk-live mk-live--sm"></span>
        <span class="auth-ticker__window">
          <span class="auth-ticker__list">
            <span>Lead cualificado desde la página de precios</span>
            <span>Nueva fuente indexada: guía de integración</span>
            <span>Conversación resuelta sin intervención del equipo</span>
            <span>Widget publicado en un dominio nuevo</span>
            <span>Lead cualificado desde la página de precios</span>
          </span>
        </span>
      </div>
    </div>
  `,
})
export class AuthAsideComponent {}
