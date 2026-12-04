import { Component, OnInit, OnDestroy } from "@angular/core";
import { NavigationEnd, Router, RouterModule, RouterOutlet } from "@angular/router";
import { Subscription } from "rxjs";
import { filter } from "rxjs/operators";
import { SessionStore } from "../../core/session.store";
import { ThemeStore } from "../../core/theme.store";
import { CkIconComponent } from "../shell/ck-icon.component";

@Component({
  selector: "app-admin-shell",
  standalone: true,
  imports: [RouterOutlet, RouterModule, CkIconComponent],
  template: `
    <div class="ck-surface--cockpit ck-shell" [attr.data-theme]="theme.dataTheme">

      <!-- ======================================================= -->
      <!-- TOPBAR — row 1, spans all 3 columns                      -->
      <!-- ======================================================= -->
      <header class="ck-appbar ck-appbar--admin">
        <a class="ck-brand" routerLink="/admin/overview">
          <span class="ck-brand__mark">T</span>
          <span class="ck-brand__name">Superadmin</span>
        </a>

        <nav class="ck-topnav">
          <a class="ck-topnav__item"
             routerLink="/admin/overview"
             [class.is-active]="adminSection === 'overview'">
            <ck-icon name="dashboard" /> <span>Overview</span>
          </a>
          <a class="ck-topnav__item"
             routerLink="/admin/requests"
             [class.is-active]="adminSection === 'platform'">
            <ck-icon name="users" /> <span>Platform</span>
          </a>
          <a class="ck-topnav__item"
             routerLink="/admin/platform"
             [class.is-active]="adminSection === 'config'">
            <ck-icon name="settings" /> <span>Config</span>
          </a>
          <a class="ck-topnav__item" routerLink="/app/dashboard">
            <ck-icon name="back" /> <span>Workspace</span>
          </a>
        </nav>

        <div class="ck-appbar__actions">
          <button class="ck-iconbtn" type="button" (click)="theme.cycle()"
                  [title]="'Theme: ' + theme.preference()"
                  [attr.aria-label]="'Theme preference: ' + theme.preference() + '. Activate to change.'">
            <ck-icon [name]="theme.preference() === 'dark' ? 'moon' : theme.preference() === 'light' ? 'sun' : 'system'" />
          </button>
          <span class="ck-badge ck-badge--danger">Superadmin</span>
          <div class="ck-user-pill">
            <span class="ck-user-pill__avatar">{{ userInitial }}</span>
            <div class="ck-user-pill__info">
              <div class="ck-user-pill__email">{{ session.user()?.email }}</div>
              <div class="ck-user-pill__role">superadmin</div>
            </div>
            <button class="ck-iconbtn ck-iconbtn--sm" type="button" (click)="logout()" title="Sign out" aria-label="Sign out"><ck-icon name="logout" /></button>
          </div>
        </div>
      </header>

      <!-- ======================================================= -->
      <!-- SIDEBAR LEFT — row 2 col 1 — dynamic sub-navigation      -->
      <!-- ======================================================= -->
      <aside class="ck-sidebar">
        <nav class="ck-nav">
          @switch (adminSection) {

            @case ('overview') {
              <div class="ck-nav__group">
                <div class="ck-nav__group-label">Platform</div>
                <a class="ck-nav__item" routerLink="/admin/overview" routerLinkActive="is-active">
                  <ck-icon name="dashboard" /> <span>Overview</span>
                </a>
              </div>
            }

            @case ('platform') {
              <div class="ck-nav__group">
                <div class="ck-nav__group-label">Platform</div>
                <a class="ck-nav__item" routerLink="/admin/requests" routerLinkActive="is-active">
                  <ck-icon name="inbox" /> <span>Access requests</span>
                  @if (pendingCount > 0) {
                    <span class="ck-nav__badge">{{ pendingCount }}</span>
                  }
                </a>
                <a class="ck-nav__item" routerLink="/admin/tenants" routerLinkActive="is-active">
                  <ck-icon name="workspace" /> <span>Tenants</span>
                </a>
                <a class="ck-nav__item" routerLink="/admin/users" routerLinkActive="is-active">
                  <ck-icon name="users" /> <span>Users</span>
                </a>
              </div>
            }

            @case ('config') {
              <div class="ck-nav__group">
                <div class="ck-nav__group-label">Configuration</div>
                <a class="ck-nav__item" routerLink="/admin/platform" routerLinkActive="is-active">
                  <ck-icon name="settings" /> <span>Platform settings</span>
                </a>
              </div>
            }

            @default {
              <div class="ck-nav__group">
                <a class="ck-nav__item" routerLink="/admin/overview" routerLinkActive="is-active">
                  <ck-icon name="dashboard" /> <span>Overview</span>
                </a>
              </div>
            }

          }

          <div class="ck-nav__group">
            <div class="ck-nav__group-label">Navigate</div>
            <a class="ck-nav__item" routerLink="/app/dashboard">
              <ck-icon name="back" /> <span>Back to workspace</span>
            </a>
          </div>
        </nav>
      </aside>

      <!-- ======================================================= -->
      <!-- CENTER CONTENT — row 2 col 2                             -->
      <!-- ======================================================= -->
      <main class="ck-main">
        <div class="ck-workbench">
          <div class="ck-route-host">
            <router-outlet />
          </div>
        </div>
      </main>

      <!-- ======================================================= -->
      <!-- SIDEBAR RIGHT — row 2 col 3 — contextual panel           -->
      <!-- ======================================================= -->
      <aside class="ck-panel-right">
        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Mode</p>
          <p class="ck-panel-section__value">Platform governance</p>
          <p class="ck-panel-section__sub">{{ session.user()?.email }}</p>
        </div>

        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Current</p>
          <p class="ck-panel-section__value">{{ shellTitle }}</p>
          <p class="ck-panel-section__sub">{{ shellSection }}</p>
        </div>

        <div class="ck-panel-section">
          <p class="ck-panel-section__label">Quick access</p>
          <div class="ck-panel-quick">
            <a class="ck-panel-quick__item" routerLink="/admin/requests"><ck-icon name="inbox" /> <span>Access requests</span><ck-icon class="ck-panel-quick__go" name="arrow" /></a>
            <a class="ck-panel-quick__item" routerLink="/admin/tenants"><ck-icon name="workspace" /> <span>Tenants</span><ck-icon class="ck-panel-quick__go" name="arrow" /></a>
            <a class="ck-panel-quick__item" routerLink="/admin/users"><ck-icon name="users" /> <span>Users</span><ck-icon class="ck-panel-quick__go" name="arrow" /></a>
            <a class="ck-panel-quick__item" routerLink="/admin/platform"><ck-icon name="settings" /> <span>Settings</span><ck-icon class="ck-panel-quick__go" name="arrow" /></a>
          </div>
        </div>
      </aside>

    </div>
  `,
})
export class AdminShellComponent implements OnInit, OnDestroy {
  pendingCount = 0;
  currentUrl = '';
  private navSub?: Subscription;

  get userInitial(): string {
    return (this.session.user()?.email ?? "A").charAt(0).toUpperCase();
  }

  get adminSection(): string {
    const url = this.currentUrl;
    if (url.includes('/admin/overview')) return 'overview';
    if (url.includes('/admin/requests') || url.includes('/admin/tenants') || url.includes('/admin/users')) return 'platform';
    if (url.includes('/admin/platform')) return 'config';
    return 'overview';
  }

  constructor(
    readonly session: SessionStore,
    readonly theme: ThemeStore,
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
    if (this.session.user()?.platformRole !== "superadmin") {
      await this.router.navigate(["/app"]);
    }
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
  }

  async logout(): Promise<void> {
    await this.session.logout();
    window.location.href = "/login";
  }

  get shellSection(): string {
    return this.routeData("section", "Platform");
  }

  get shellTitle(): string {
    return this.routeData("title", "Overview");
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
