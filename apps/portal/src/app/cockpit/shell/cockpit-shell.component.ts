import { Component, OnInit, OnDestroy } from "@angular/core";
import { NavigationEnd, Router, RouterModule, RouterOutlet } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { Subscription } from "rxjs";
import { filter } from "rxjs/operators";
import { SessionStore } from "../../core/session.store";
import { ThemeStore } from "../../core/theme.store";
import { PortalApiService } from "../../core/portal-api.service";
import { CockpitStore } from "../cockpit-store.service";
import { CkIconComponent } from "./ck-icon.component";

interface NavLink { label: string; link: string; icon: string; exact?: boolean }
interface NavGroup { label: string; links: NavLink[] }

const TOPNAV: (NavLink & { section: string })[] = [
  { section: "dashboard", label: "Dashboard", link: "/app/dashboard", icon: "dashboard" },
  { section: "bots", label: "Bots", link: "/app/bots", icon: "bots" },
  { section: "conversations", label: "Conversations", link: "/app/conversations", icon: "conversations" },
  { section: "knowledge", label: "Knowledge", link: "/app/knowledge", icon: "knowledge" },
  { section: "analytics", label: "Analytics", link: "/app/analytics", icon: "analytics" },
  { section: "channels", label: "Channels", link: "/app/channels", icon: "channels" },
  { section: "settings", label: "Settings", link: "/app/settings", icon: "settings" },
];

const SIDENAV: Record<string, NavGroup[]> = {
  dashboard: [{ label: "Overview", links: [
    { label: "Dashboard", link: "/app/dashboard", icon: "dashboard" },
    { label: "Contact requests", link: "/app/conversations/live", icon: "live" },
    { label: "Leads", link: "/app/leads", icon: "leads" },
  ] }],
  bots: [{ label: "Bots", links: [
    { label: "All bots", link: "/app/bots", icon: "bots", exact: true },
    { label: "Create bot", link: "/app/bots/new", icon: "plus" },
    { label: "Deployments", link: "/app/deployments", icon: "deploy" },
  ] }],
  conversations: [{ label: "Conversations", links: [
    { label: "History", link: "/app/conversations", icon: "history", exact: true },
    { label: "Contact requests", link: "/app/conversations/live", icon: "live" },
  ] }],
  knowledge: [{ label: "Knowledge base", links: [
    { label: "Sources", link: "/app/knowledge", icon: "sources", exact: true },
    { label: "Documents", link: "/app/knowledge/documents", icon: "documents" },
    { label: "Ingestion jobs", link: "/app/knowledge/ingestions", icon: "refresh" },
    { label: "Schedules", link: "/app/knowledge/schedules", icon: "calendar" },
  ] }],
  analytics: [{ label: "Analytics and data", links: [
    { label: "Overview", link: "/app/analytics", icon: "analytics" },
    { label: "Leads", link: "/app/leads", icon: "leads" },
  ] }],
  channels: [{ label: "Channels", links: [
    { label: "All channels", link: "/app/channels", icon: "channels" },
  ] }],
  settings: [
    { label: "Settings", links: [
      { label: "Workspace", link: "/app/settings", icon: "workspace", exact: true },
      { label: "Members", link: "/app/settings/members", icon: "users" },
      { label: "Notifications", link: "/app/settings/notifications", icon: "bell" },
    ] },
    { label: "Developer", links: [
      { label: "API and embed", link: "/app/developers", icon: "code" },
      { label: "API keys", link: "/app/settings/api-keys", icon: "key" },
      { label: "Webhooks", link: "/app/settings/webhooks", icon: "webhook" },
    ] },
  ],
};

const QUICK: NavLink[] = [
  { label: "New bot", link: "/app/bots/new", icon: "plus" },
  { label: "Conversations", link: "/app/conversations", icon: "conversations" },
  { label: "Knowledge", link: "/app/knowledge", icon: "knowledge" },
  { label: "Analytics", link: "/app/analytics", icon: "analytics" },
  { label: "Leads", link: "/app/leads", icon: "leads" },
];

@Component({
  selector: "app-cockpit-shell",
  standalone: true,
  imports: [RouterOutlet, RouterModule, FormsModule, CkIconComponent],
  template: `
    <div class="ck-surface--cockpit ck-shell" [attr.data-theme]="theme.dataTheme">

      <header class="ck-appbar">
        <a class="ck-brand" routerLink="/app/dashboard">
          <span class="ck-brand__mark">T</span>
          <span class="ck-brand__name">Talkaris</span>
        </a>

        <nav class="ck-topnav" aria-label="Sections">
          @for (item of topnav; track item.section) {
            <a class="ck-topnav__item" [routerLink]="item.link"
               [class.is-active]="activeSection === item.section"
               [attr.aria-current]="activeSection === item.section ? 'page' : null">
              <ck-icon [name]="item.icon" /> <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="ck-appbar__actions">
          <button class="ck-iconbtn" type="button" (click)="theme.cycle()"
                  [title]="'Theme: ' + theme.preference()"
                  [attr.aria-label]="'Theme preference: ' + theme.preference() + '. Activate to change.'">
            <ck-icon [name]="theme.preference() === 'dark' ? 'moon' : theme.preference() === 'light' ? 'sun' : 'system'" />
          </button>
          <div class="ck-user-pill">
            <span class="ck-user-pill__avatar">{{ userInitial }}</span>
            <div class="ck-user-pill__info">
              <div class="ck-user-pill__email">{{ session.user()?.email }}</div>
              <div class="ck-user-pill__role">{{ session.user()?.platformRole }}</div>
            </div>
            <button class="ck-iconbtn ck-iconbtn--sm" type="button" (click)="logout()" title="Sign out" aria-label="Sign out">
              <ck-icon name="logout" />
            </button>
          </div>
        </div>
      </header>

      <aside class="ck-sidebar">
        <label class="ck-workspace">
          <span class="ck-workspace__label">Workspace</span>
          <select class="ck-workspace__select"
                  [ngModel]="store.activeTenantId()"
                  (ngModelChange)="store.setActiveTenantId($event)">
            @for (t of store.tenants(); track t.id) {
              <option [value]="t.id" [selected]="t.id === store.activeTenantId()">{{ t.name }}</option>
            }
          </select>
        </label>

        <nav class="ck-nav" aria-label="Section pages">
          @for (group of sideGroups; track group.label) {
            <div class="ck-nav__group">
              <div class="ck-nav__group-label">{{ group.label }}</div>
              @for (link of group.links; track link.link) {
                <a class="ck-nav__item" [routerLink]="link.link" routerLinkActive="is-active"
                   [routerLinkActiveOptions]="{ exact: !!link.exact }">
                  <ck-icon [name]="link.icon" /> <span>{{ link.label }}</span>
                </a>
              }
            </div>
          }

          @if (session.user()?.platformRole === 'superadmin') {
            <div class="ck-nav__group">
              <div class="ck-nav__group-label">Admin</div>
              <a class="ck-nav__item" routerLink="/admin/overview">
                <ck-icon name="shield" /> <span>Superadmin</span>
              </a>
            </div>
          }
        </nav>
      </aside>

      <main class="ck-main">
        <div class="ck-workbench">
          <div class="ck-route-host">
            <router-outlet />
          </div>
        </div>
      </main>

      <aside class="ck-panel-right">
        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Workspace</p>
          <p class="ck-panel-section__value">{{ store.activeTenant()?.name ?? '—' }}</p>
          <p class="ck-panel-section__sub">{{ session.user()?.platformRole }}</p>
        </div>

        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Current</p>
          <p class="ck-panel-section__value">{{ shellTitle }}</p>
          <p class="ck-panel-section__sub">{{ shellSection }}</p>
        </div>

        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Quick access</p>
          <div class="ck-panel-quick">
            @for (q of quick; track q.link) {
              <a class="ck-panel-quick__item" [routerLink]="q.link">
                <ck-icon [name]="q.icon" /> <span>{{ q.label }}</span>
                <ck-icon class="ck-panel-quick__go" name="arrow" />
              </a>
            }
          </div>
        </div>
      </aside>

    </div>
  `,
})
export class CockpitShellComponent implements OnInit, OnDestroy {
  readonly topnav = TOPNAV;
  readonly quick = QUICK;
  currentUrl = '';
  private navSub?: Subscription;

  get userInitial(): string {
    const email = this.session.user()?.email ?? "?";
    return email.charAt(0).toUpperCase();
  }

  get activeSection(): string {
    const url = this.currentUrl;
    if (url.includes('/app/bots') || url.includes('/app/deployments')) return 'bots';
    if (url.includes('/app/conversations')) return 'conversations';
    if (url.includes('/app/knowledge')) return 'knowledge';
    if (url.includes('/app/analytics') || url.includes('/app/leads')) return 'analytics';
    if (url.includes('/app/channels')) return 'channels';
    if (url.includes('/app/settings') || url.includes('/app/developers')) return 'settings';
    return 'dashboard';
  }

  get sideGroups(): NavGroup[] {
    return SIDENAV[this.activeSection];
  }

  constructor(
    readonly session: SessionStore,
    readonly store: CockpitStore,
    readonly theme: ThemeStore,
    private readonly api: PortalApiService,
    private readonly router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    this.currentUrl = this.router.url;
    this.navSub = this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe(() => {
      this.currentUrl = this.router.url;
    });

    await this.session.ensureLoaded();
    if (!this.session.user()) {
      await this.router.navigate(["/login"]);
      return;
    }
    const tenants = await this.api.listTenants();
    this.store.setTenants(tenants);
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
  }

  async logout(): Promise<void> {
    await this.session.logout();
    window.location.href = "/login";
  }

  get shellSection(): string {
    return this.routeData("section", "Workspace");
  }

  get shellTitle(): string {
    return this.routeData("title", "Dashboard");
  }

  private routeData(key: string, fallback: string): string {
    let snapshot = this.router.routerState.snapshot.root;
    while (snapshot.firstChild) {
      snapshot = snapshot.firstChild;
    }
    const value = snapshot.data[key];
    return typeof value === "string" && value.trim() ? value : fallback;
  }
}
