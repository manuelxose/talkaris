import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, Input } from "@angular/core";
import { CkIconComponent } from "../cockpit/shell/ck-icon.component";
import { PublicLocale } from "../content/public-site";

export type MkSceneKind =
  | "chat"
  | "platform"
  | "integrations"
  | "knowledge"
  | "inbox"
  | "answers"
  | "editorial"
  | "pricing"
  | "outcomes"
  | "models";

/**
 * Coded product scenes for the public site. They replace the old raster illustrations:
 * each one shows a believable slice of the product and animates once on entry, with a
 * calm loop after. Data is illustrative, never a claim.
 */
@Component({
  selector: "mk-scene",
  standalone: true,
  imports: [CkIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "mk-scene", role: "img", "[attr.aria-label]": "label", "[attr.data-kind]": "kind" },
  template: `
    @switch (kind) {
      @case ("chat") {
        <div class="mk-browser">
          <div class="mk-browser__bar" aria-hidden="true">
            <span class="mk-browser__dots"><i></i><i></i><i></i></span>
            <span class="mk-browser__url">{{ es ? "tuempresa.com/precios" : "yourcompany.com/pricing" }}</span>
          </div>
          <div class="mk-browser__page" aria-hidden="true">
            <span class="mk-sk mk-sk--title"></span>
            <span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span>
            <span class="mk-sk mk-sk--block"></span>
            <span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span>
          </div>
          <div class="mk-widget" aria-hidden="true">
            <div class="mk-widget__head">
              <span class="mk-widget__avatar">T</span>
              <span class="mk-widget__who">
                <strong>{{ es ? "Asistente de Tuempresa" : "Yourcompany assistant" }}</strong>
                <small><span class="mk-live mk-live--sm"></span>{{ es ? "En línea" : "Online" }}</small>
              </span>
            </div>
            <div class="mk-widget__body">
              <p class="mk-msg mk-msg--1">{{ es ? "Hola, soy el asistente de Tuempresa. ¿En qué te ayudo?" : "Hi, I am the Yourcompany assistant. How can I help?" }}</p>
              <p class="mk-msg mk-msg--user mk-msg--2">{{ es ? "¿El plan Growth incluye integración con nuestro CRM?" : "Does the Growth plan include a CRM integration?" }}</p>
              <div class="mk-msg mk-msg--3">
                {{ es ? "Growth incluye API y solicitudes de contacto a tu equipo. La integración con CRM está en Enterprise." : "Growth includes the API and contact requests to your team. CRM integrations come with Enterprise." }}
                <span class="mk-sources">
                  <span class="mk-source">1 · {{ es ? "Precios" : "Pricing" }}</span>
                  <span class="mk-source">2 · {{ es ? "Integraciones" : "Integrations" }}</span>
                </span>
              </div>
              <p class="mk-msg mk-msg--user mk-msg--4">{{ es ? "Vale, quiero hablar con ventas" : "OK, I would like to talk to sales" }}</p>
              <span class="mk-typing mk-msg--5"><i></i><i></i><i></i></span>
            </div>
            <div class="mk-widget__input">
              <span>{{ es ? "Escribe tu pregunta" : "Type your question" }}</span>
              <ck-icon name="send" />
            </div>
          </div>
        </div>
        <div class="mk-scene__lead" aria-hidden="true">
          <span class="mk-scene__lead-icon"><ck-icon name="leads" /></span>
          <span><strong>{{ es ? "Lead cualificado" : "Qualified lead" }}</strong><small>{{ es ? "Demo solicitada · Growth" : "Demo requested · Growth" }}</small></span>
        </div>
      }

      @case ("platform") {
        <div class="mk-browser" aria-hidden="true">
          <div class="mk-browser__bar">
            <span class="mk-browser__dots"><i></i><i></i><i></i></span>
            <span class="mk-browser__url">app.talkaris.com/dashboard</span>
          </div>
          <div class="mk-dash">
            <span class="mk-dash__side"><i class="is-on"></i><i></i><i></i><i></i><i></i></span>
            <div class="mk-dash__main">
              <div class="mk-dash__kpis">
                <span class="mk-kpi"><small>{{ es ? "Conversaciones" : "Conversations" }}</small><strong>1.284</strong><em>+12% {{ es ? "vs mes anterior" : "vs last month" }}</em></span>
                <span class="mk-kpi"><small>Leads</small><strong>96</strong><em>+8 {{ es ? "vs mes anterior" : "vs last month" }}</em></span>
                <span class="mk-kpi"><small>{{ es ? "Resueltas sin equipo" : "Resolved without team" }}</small><strong>71%</strong><em>{{ es ? "últimos 30 días" : "last 30 days" }}</em></span>
              </div>
              <div class="mk-dash__chart">
                <svg viewBox="0 0 320 110" preserveAspectRatio="none">
                  <path class="mk-grid-line" d="M0 27H320 M0 55H320 M0 83H320" />
                  <path class="mk-plot mk-plot--prev" d="M0 92 C40 88 60 80 90 82 S150 70 180 72 S240 60 270 62 S300 56 320 54" />
                  <path class="mk-plot" d="M0 96 C30 90 55 74 85 70 S140 60 170 48 S230 40 260 30 S300 22 320 16" />
                  <circle class="mk-plot__dot" cx="320" cy="16" r="4" />
                </svg>
              </div>
              <span class="mk-feed">
                <span class="mk-feed__row"><i class="mk-dot mk-dot--ok"></i>{{ es ? "Lead cualificado · Growth" : "Qualified lead · Growth" }}<small>2 min</small></span>
                <span class="mk-feed__row"><i class="mk-dot"></i>{{ es ? "Handover a soporte" : "Handover to support" }}<small>6 min</small></span>
                <span class="mk-feed__row"><i class="mk-dot"></i>{{ es ? "Fuente reindexada · precios" : "Source reindexed · pricing" }}<small>12 min</small></span>
              </span>
            </div>
          </div>
        </div>
      }

      @case ("integrations") {
        <div class="mk-panel mk-hub" aria-hidden="true">
          <svg class="mk-hub__lines" viewBox="0 0 400 320" preserveAspectRatio="none">
            <path d="M200 160 L70 60" /><path d="M200 160 L200 40" /><path d="M200 160 L330 60" />
            <path d="M200 160 L360 170" /><path d="M200 160 L320 270" /><path d="M200 160 L200 285" />
            <path d="M200 160 L80 270" /><path d="M200 160 L40 170" />
          </svg>
          <span class="mk-hub__core"><span>T</span></span>
          @for (node of hubNodes; track node) {
            <span class="mk-hub__node">{{ node }}</span>
          }
        </div>
      }

      @case ("knowledge") {
        <div class="mk-panel mk-ingest" aria-hidden="true">
          <div class="mk-panel__head">
            <strong>{{ es ? "Fuentes del proyecto" : "Project sources" }}</strong>
            <span class="mk-chip"><span class="mk-live mk-live--sm"></span>{{ es ? "Sincronizando" : "Syncing" }}</span>
          </div>
          @for (src of sources; track src.name) {
            <span class="mk-ingest__row">
              <span class="mk-ingest__icon"><ck-icon [name]="src.icon" /></span>
              <span class="mk-ingest__name">{{ src.name }}<small>{{ src.kind }}</small></span>
              <span class="mk-meter"><i></i></span>
              <span class="mk-ingest__ok"><ck-icon name="check" /></span>
            </span>
          }
          <span class="mk-ingest__foot">{{ es ? "Respuestas citadas solo desde estas fuentes" : "Answers cite only these sources" }}</span>
        </div>
      }

      @case ("inbox") {
        <div class="mk-panel mk-inbox" aria-hidden="true">
          <div class="mk-panel__head">
            <strong>{{ es ? "Conversaciones" : "Conversations" }}</strong>
            <span class="mk-seg"><b>{{ es ? "Todas" : "All" }}</b><span>Leads</span><span>Handover</span></span>
          </div>
          @for (row of inbox; track row.who) {
            <span class="mk-inbox__row">
              <span class="mk-avatar">{{ row.who[0] }}</span>
              <span class="mk-inbox__text"><strong>{{ row.who }}</strong><small>{{ row.text }}</small></span>
              <span class="mk-chip">{{ row.tag }}</span>
            </span>
          }
        </div>
      }

      @case ("answers") {
        <div class="mk-panel mk-answer" aria-hidden="true">
          <span class="mk-search"><ck-icon name="sparkle" /><span class="mk-search__typed">{{ es ? "¿Cómo se instala el chatbot en mi web?" : "How do I install the chatbot on my site?" }}</span></span>
          <div class="mk-answer__card">
            <p>{{ es ? "Copia una línea de código con tu site key y pégala antes de cerrar el body. El widget carga con tu marca y responde con tus fuentes." : "Copy one line of code with your site key and paste it before the closing body tag. The widget loads with your brand and answers from your sources." }}</p>
            <code class="mk-code">&lt;script src="…/embed.js" data-site-key="…"&gt;&lt;/script&gt;</code>
            <span class="mk-sources"><span class="mk-source">1 · {{ es ? "Guía de instalación" : "Install guide" }}</span><span class="mk-source">2 · FAQ</span></span>
          </div>
        </div>
      }

      @case ("editorial") {
        <div class="mk-stack" aria-hidden="true">
          @for (post of posts; track post.title) {
            <span class="mk-post">
              <span class="mk-post__cover"><i></i><i></i><i></i></span>
              <span class="mk-chip">{{ post.tag }}</span>
              <strong>{{ post.title }}</strong>
              <span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span>
            </span>
          }
        </div>
      }

      @case ("pricing") {
        <div class="mk-panel mk-plans" aria-hidden="true">
          <div class="mk-plans__cols">
            <span class="mk-plan"><small>Starter</small><strong>149 €</strong><span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span></span>
            <span class="mk-plan mk-plan--on"><small>Growth</small><strong>399 €</strong><span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span></span>
            <span class="mk-plan"><small>Enterprise</small><strong>{{ es ? "A medida" : "Custom" }}</strong><span class="mk-sk"></span><span class="mk-sk mk-sk--short"></span></span>
          </div>
          <span class="mk-usage">
            <span class="mk-usage__label">{{ es ? "Conversaciones este mes" : "Conversations this month" }}<small>6.420 / 10.000</small></span>
            <span class="mk-meter mk-meter--usage"><i></i></span>
          </span>
        </div>
      }

      @case ("outcomes") {
        <div class="mk-panel mk-outcomes" aria-hidden="true">
          <div class="mk-panel__head"><strong>{{ es ? "Patrones de despliegue" : "Deployment patterns" }}</strong></div>
          @for (row of outcomes; track row.title) {
            <span class="mk-outcome">
              <span class="mk-outcome__top"><strong>{{ row.title }}</strong><small>{{ row.goal }}</small></span>
              <span class="mk-meter"><i></i></span>
            </span>
          }
        </div>
      }

      @case ("models") {
        <div class="mk-panel mk-models" aria-hidden="true">
          <div class="mk-panel__head">
            <strong>{{ es ? "Modelo por proyecto" : "Model per project" }}</strong>
            <span class="mk-chip">{{ es ? "Proyecto · Soporte" : "Project · Support" }}</span>
          </div>
          <span class="mk-models__list">
            <span class="mk-models__pick"></span>
            @for (m of models; track m.name) {
              <span class="mk-models__row"><span class="mk-avatar">{{ m.name[0] }}</span><strong>{{ m.name }}</strong><small>{{ m.model }}</small></span>
            }
          </span>
        </div>
      }
    }
  `,
})
export class MkSceneComponent {
  @Input() kind: MkSceneKind = "chat";
  @Input() locale: PublicLocale = "es";

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Hold the choreography until the scene is on screen; without JS it simply plays on load.
    afterNextRender(() => {
      if (typeof IntersectionObserver === "undefined") return;
      host.classList.add("is-armed");
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          host.classList.add("is-live");
          io.disconnect();
        }
      }, { threshold: 0.25 });
      io.observe(host);
    });
  }

  get es(): boolean {
    return this.locale === "es";
  }

  get label(): string {
    const es: Record<MkSceneKind, string> = {
      chat: "Ejemplo de conversación con el chatbot de Talkaris en la web de una empresa, con respuestas que citan sus fuentes",
      platform: "Panel de Talkaris con conversaciones, leads y actividad reciente",
      integrations: "Talkaris conectado con la web, CRM, helpdesk, canales y modelos de IA",
      knowledge: "Fuentes de conocimiento de un proyecto indexándose en Talkaris",
      inbox: "Bandeja de conversaciones con leads y solicitudes de contacto",
      answers: "Respuesta del asistente a una pregunta frecuente, con sus fuentes",
      editorial: "Artículos del blog de Talkaris",
      pricing: "Planes de Talkaris y consumo del mes",
      outcomes: "Patrones de despliegue de Talkaris por tipo de empresa",
      models: "Selección del modelo de IA por proyecto en Talkaris",
    };
    const en: Record<MkSceneKind, string> = {
      chat: "Example conversation with the Talkaris chatbot on a company website, with answers that cite their sources",
      platform: "Talkaris dashboard with conversations, leads and recent activity",
      integrations: "Talkaris connected to the website, CRM, helpdesk, channels and AI models",
      knowledge: "A project's knowledge sources being indexed in Talkaris",
      inbox: "Conversation inbox with leads and contact requests",
      answers: "Assistant answer to a frequent question, with its sources",
      editorial: "Talkaris blog articles",
      pricing: "Talkaris plans and monthly usage",
      outcomes: "Talkaris deployment patterns by company type",
      models: "Choosing the AI model per project in Talkaris",
    };
    return (this.es ? es : en)[this.kind];
  }

  readonly hubNodes = ["Web", "OpenAI", "HubSpot", "Zendesk", "Notion", "Telegram", "YouTube", "Anthropic"];

  readonly models = [
    { name: "OpenAI", model: "GPT" },
    { name: "Anthropic", model: "Claude" },
    { name: "Google", model: "Gemini" },
    { name: "DeepSeek", model: "DeepSeek" },
  ];

  get sources() {
    return [
      { icon: "sources", name: "sitemap.xml", kind: this.es ? "48 páginas" : "48 pages" },
      { icon: "documents", name: "guia-onboarding.pdf", kind: "PDF" },
      { icon: "code", name: "docs.tuempresa.com", kind: "HTML" },
      { icon: "knowledge", name: this.es ? "precios.md" : "pricing.md", kind: "Markdown" },
    ];
  }

  get inbox() {
    return this.es
      ? [
          { who: "Laura M.", text: "¿Tenéis integración con HubSpot?", tag: "Lead" },
          { who: "Diego R.", text: "No encuentro cómo cambiar el plan", tag: "Resuelta" },
          { who: "Marta S.", text: "Necesito hablar con alguien de soporte", tag: "Handover" },
          { who: "Iván P.", text: "¿Funciona en Telegram?", tag: "Resuelta" },
        ]
      : [
          { who: "Laura M.", text: "Do you integrate with HubSpot?", tag: "Lead" },
          { who: "Diego R.", text: "I can't find how to change my plan", tag: "Resolved" },
          { who: "Marta S.", text: "I need to talk to someone in support", tag: "Handover" },
          { who: "Ivan P.", text: "Does it work on Telegram?", tag: "Resolved" },
        ];
  }

  get posts() {
    return this.es
      ? [
          { tag: "Guía", title: "Cómo preparar tu documentación para un chatbot" },
          { tag: "Producto", title: "Handover humano sin perder el contexto" },
          { tag: "SEO", title: "Chatbots con IA y contenido que posiciona" },
        ]
      : [
          { tag: "Guide", title: "Preparing your documentation for a chatbot" },
          { tag: "Product", title: "Human handover without losing context" },
          { tag: "SEO", title: "AI chatbots and content that ranks" },
        ];
  }

  get outcomes() {
    return this.es
      ? [
          { title: "SaaS", goal: "Onboarding y soporte en producto" },
          { title: "E-commerce B2B", goal: "Captación y cualificación" },
          { title: "Portal interno", goal: "Documentación consultable" },
        ]
      : [
          { title: "SaaS", goal: "In-product onboarding and support" },
          { title: "B2B e-commerce", goal: "Capture and qualification" },
          { title: "Internal portal", goal: "Searchable documentation" },
        ];
  }
}
