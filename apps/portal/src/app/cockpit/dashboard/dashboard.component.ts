import { Component, OnInit, effect } from "@angular/core";
import { DatePipe } from "@angular/common";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { PortalApiService } from "../../core/portal-api.service";
import { SessionStore } from "../../core/session.store";
import { Project, IngestionItem, SatisfactionStats, AnalyticsTrends } from "../../core/models";
import {
  DayPoint, GAUGE_ARC, GAUGE_TICKS, HeatCell, gaugePoint, heatWeeks, niceMax, shortDate, sparkPath, weekTotals,
} from "./dashboard-charts";

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [RouterModule, DatePipe],
  template: `
    <div class="ck-content">
      <!-- Page header -->
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">
            Good {{ greeting }}, {{ firstName }}
          </h1>
          <p class="ck-page-header__sub">
            {{ store.activeTenant()?.name ?? 'Your workspace' }} · Platform overview
          </p>
        </div>
        <div class="ck-page-header__actions">
          <a class="ck-btn ck-btn--primary" routerLink="/app/bots/new">+ New Bot</a>
        </div>
      </div>

      <!-- Key figures -->
      <section class="ck-kpis" aria-label="Key figures">
        <article class="ck-kpi ck-kpi--sky">
          <h2 class="ck-kpi__label">Messages, 30 days</h2>
          <div class="ck-kpi__body">
            <div>
              <p class="ck-kpi__value">{{ trends ? fmt(totalMessages) : '—' }}</p>
              <p class="ck-kpi__sub">{{ overview?.stats?.['projects'] ?? 0 }} active bots</p>
            </div>
            @if (weeks.length) {
              <svg class="ck-kpi__chart" viewBox="0 0 84 44" aria-hidden="true">
                @for (w of weeks; track $index; let i = $index; let last = $last) {
                  <rect class="ck-kpi__well" [attr.x]="i * 21 + 4" y="0" width="13" height="44" rx="5" />
                  <rect [class]="last ? 'ck-kpi__bar ck-kpi__bar--on' : 'ck-kpi__bar'" [attr.x]="i * 21 + 4"
                        [attr.y]="44 - barH(w, weekMax, 44)" width="13" [attr.height]="barH(w, weekMax, 44)" rx="5" />
                }
              </svg>
            }
          </div>
          <a class="ck-kpi__more" routerLink="/app/analytics">See analytics</a>
        </article>

        <article class="ck-kpi ck-kpi--mint">
          <h2 class="ck-kpi__label">Conversations</h2>
          <div class="ck-kpi__body">
            <div>
              <p class="ck-kpi__value">{{ fmt(overview?.stats?.['conversations']) }}</p>
              <p class="ck-kpi__sub">All time</p>
            </div>
            @if (spark) {
              <svg class="ck-kpi__chart" viewBox="0 0 84 40" aria-hidden="true">
                <path class="ck-kpi__spark" [attr.d]="spark" />
              </svg>
            }
          </div>
          <a class="ck-kpi__more" routerLink="/app/conversations">See conversations</a>
        </article>

        <article class="ck-kpi ck-kpi--lemon">
          <h2 class="ck-kpi__label">Knowledge sources</h2>
          <div class="ck-kpi__body">
            <div>
              <p class="ck-kpi__value">{{ fmt(overview?.stats?.['sources']) }}</p>
              <p class="ck-kpi__sub">{{ recentJobs.length }} recent syncs</p>
            </div>
            @if (recentJobs.length) {
              <svg class="ck-kpi__chart ck-kpi__chart--ring" viewBox="0 0 44 44" role="img"
                   [attr.aria-label]="syncShare + '% of recent syncs succeeded'">
                <circle class="ck-kpi__ring-track" cx="22" cy="22" r="17" />
                <circle class="ck-kpi__ring" cx="22" cy="22" r="17" pathLength="100"
                        [attr.stroke-dasharray]="syncShare + ' 200'" />
                <text class="ck-kpi__ring-text" x="22" y="22">{{ syncShare }}%</text>
              </svg>
            }
          </div>
          <a class="ck-kpi__more" routerLink="/app/knowledge/ingestions">See syncs</a>
        </article>

        <article class="ck-kpi ck-kpi--coral">
          <h2 class="ck-kpi__label">Avg CSAT</h2>
          <div class="ck-kpi__body">
            <div>
              <p class="ck-kpi__value">{{ csat ? csat.avg.toFixed(1) + ' / 5' : '—' }}</p>
              <p class="ck-kpi__sub">{{ csat ? csat.total + ' ratings' : 'No ratings yet' }}</p>
            </div>
            @if (csat) {
              <svg class="ck-kpi__chart" viewBox="0 0 84 44" aria-hidden="true">
                @for (n of csatDist; track $index; let i = $index; let last = $last) {
                  <rect class="ck-kpi__well" [attr.x]="i * 16 + 6" y="0" width="8" height="44" rx="3" />
                  <rect [class]="last ? 'ck-kpi__bar ck-kpi__bar--on' : 'ck-kpi__bar'" [attr.x]="i * 16 + 6"
                        [attr.y]="44 - barH(n, csatMax, 44)" width="8" [attr.height]="barH(n, csatMax, 44)" rx="3" />
                }
              </svg>
            }
          </div>
          <a class="ck-kpi__more" routerLink="/app/analytics">See feedback</a>
        </article>
      </section>

      <div class="ck-dash-grid">
        <!-- Resolution gauge -->
        <section class="ck-card ck-dash-gauge" aria-label="Resolution score">
          <div class="ck-card__header">
            <div>
              <p class="ck-card__title">Resolution score</p>
              <p class="ck-card__sub">Conversations solved without a human, 30 days</p>
            </div>
          </div>
          @if (trends?.resolutionRate != null) {
            <div class="ck-gauge">
              <svg viewBox="0 0 240 136" role="img" [attr.aria-label]="'Resolution rate ' + resolution + '%'">
                <defs>
                  <linearGradient id="ck-gauge-grad" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" class="ck-gauge__stop-a" />
                    <stop offset="1" class="ck-gauge__stop-b" />
                  </linearGradient>
                </defs>
                @for (t of ticks; track $index) {
                  <line [class]="t.at <= resolution ? 'ck-gauge__tick is-lit' : 'ck-gauge__tick'"
                        [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" />
                }
                <path class="ck-gauge__track" [attr.d]="arc" />
                <path class="ck-gauge__value" [attr.d]="arc" pathLength="100" [attr.stroke-dasharray]="resolution + ' 200'" />
                <circle class="ck-gauge__knob" r="10" [attr.cx]="knob.x" [attr.cy]="knob.y" />
                <circle class="ck-gauge__knob-dot" r="4" [attr.cx]="knob.x" [attr.cy]="knob.y" />
              </svg>
              <div class="ck-gauge__readout">
                <b>{{ resolution }}</b><small>% resolved</small>
              </div>
            </div>
            <p class="ck-dash-note__title">{{ scoreNote[0] }}</p>
            <p class="ck-card__sub">{{ scoreNote[1] }}</p>
            <a class="ck-dash-link" routerLink="/app/knowledge">Improve answers →</a>
          } @else {
            <div class="ck-empty">
              <p class="ck-empty__title">No score yet</p>
              <p class="ck-empty__sub">It appears once your bots have had conversations.</p>
            </div>
          }
        </section>

        <!-- Daily messages -->
        <section class="ck-card ck-dash-bars" aria-label="Messages per day">
          <div class="ck-card__header">
            <div>
              <p class="ck-card__title">Messages per day</p>
              <p class="ck-card__sub" aria-live="polite">
                @if (shownDay) {
                  {{ dateLabel(shownDay.date) }} · {{ fmt(shownDay.messages) }} messages · {{ fmt(shownDay.resolved) }} resolved · {{ fmt(shownDay.handovers) }} handovers
                } @else {
                  Last 30 days
                }
              </p>
            </div>
          </div>
          @if (series.length) {
            <div class="ck-bars">
              <svg class="ck-bars__plot" [attr.viewBox]="'0 0 ' + series.length * 10 + ' 100'" preserveAspectRatio="none" aria-hidden="true">
                @for (y of [0, 25, 50, 75]; track y) {
                  <line class="ck-bars__grid" x1="0" [attr.x2]="series.length * 10" [attr.y1]="y" [attr.y2]="y" />
                }
                @for (d of series; track d.date; let i = $index) {
                  <rect [class]="i === shown ? 'ck-bars__bar is-on' : 'ck-bars__bar'"
                        [attr.x]="i * 10 + 2" width="6" [attr.y]="100 - barH(d.messages, axisMax, 100)" [attr.height]="barH(d.messages, axisMax, 100)" />
                }
                <line class="ck-bars__avg" x1="0" [attr.x2]="series.length * 10" [attr.y1]="100 - barH(avgMessages, axisMax, 100)" [attr.y2]="100 - barH(avgMessages, axisMax, 100)" />
              </svg>
              <div class="ck-bars__hits" role="group" aria-label="Messages per day. Use the arrow keys to read each day." (mouseleave)="shown = pinned">
                @for (d of series; track d.date; let i = $index) {
                  <button type="button" class="ck-bars__hit" [attr.tabindex]="i === pinned ? 0 : -1"
                          [attr.aria-label]="dateLabel(d.date) + ': ' + d.messages + ' messages'"
                          (mouseenter)="shown = i" (focus)="shown = i" (blur)="shown = pinned"
                          (click)="pinned = i; shown = i" (keydown)="onBarKey($event, i)"></button>
                }
              </div>
              <span class="ck-bars__axis-max">{{ fmt(axisMax) }}</span>
            </div>
            <div class="ck-bars__dates">
              <span>{{ dateLabel(series[0].date) }}</span>
              <span class="ck-bars__avg-label">avg {{ fmt(avgMessages) }}/day</span>
              <span>{{ dateLabel(series[series.length - 1].date) }}</span>
            </div>
          } @else {
            <div class="ck-empty">
              <p class="ck-empty__title">No messages yet</p>
              <p class="ck-empty__sub">Embed a bot on your site to start collecting conversations.</p>
              <a class="ck-btn ck-btn--secondary" routerLink="/app/developers">Get embed snippet</a>
            </div>
          }
        </section>

        <!-- Weekday heatmap -->
        <section class="ck-card ck-dash-heat" aria-label="Messages by day of week">
          <div class="ck-card__header">
            <div>
              <p class="ck-card__title">Busy days</p>
              <p class="ck-card__sub">Messages by weekday, one row per week</p>
            </div>
            <div class="ck-heat-legend" aria-hidden="true">
              <span>less</span>
              @for (l of [0, 1, 2, 3, 4]; track l) { <i [class]="'ck-heat ck-heat--' + l"></i> }
              <span>more</span>
            </div>
          </div>
          @if (heat.length) {
            <div class="ck-heat-grid" role="img" [attr.aria-label]="busiestLabel">
              <span></span>
              @for (d of weekdays; track d) { <span class="ck-heat-grid__day">{{ d }}</span> }
              @for (row of heat; track $index) {
                <span class="ck-heat-grid__week">{{ weekLabel(row) }}</span>
                @for (c of row; track $index) {
                  <i [class]="'ck-heat ck-heat--' + c.level + (c.date ? '' : ' is-blank')"
                     [attr.title]="c.date ? dateLabel(c.date) + ': ' + c.messages + ' messages' : null"></i>
                }
              }
            </div>
          } @else {
            <div class="ck-empty">
              <p class="ck-empty__sub">Nothing to show yet.</p>
            </div>
          }
        </section>

        <!-- Active bots -->
        <div class="ck-card ck-dash-bots">
          <div class="ck-card__header">
            <div>
              <p class="ck-card__title">Bots</p>
              <p class="ck-card__sub">Your active AI assistants</p>
            </div>
            <a class="ck-btn ck-btn--secondary ck-btn--sm" routerLink="/app/bots">View all</a>
          </div>

          @if (projects.length > 0) {
            <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
              <table class="ck-table">
                <thead>
                  <tr>
                    <th>Bot</th>
                    <th>Key</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (bot of projects.slice(0, 5); track bot.id) {
                    <tr>
                      <td class="ck-table__cell--strong">{{ bot.botName }}</td>
                      <td class="ck-table__cell--mono">{{ bot.projectKey }}</td>
                      <td>
                        <span class="ck-badge" [class]="statusBadgeClass(bot.status)">
                          <span class="ck-dot"></span>
                          {{ bot.status ?? 'active' }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="ck-empty">
              <div class="ck-empty__icon">◈</div>
              <p class="ck-empty__title">No bots yet</p>
              <p class="ck-empty__sub">Create your first AI assistant to get started.</p>
              <a class="ck-btn ck-btn--primary" routerLink="/app/bots/new">Create Bot</a>
            </div>
          }
        </div>
      </div>

      <div class="ck-grid-two">

        <!-- Recent ingestion activity -->
        <div class="ck-card">
          <div class="ck-card__header">
            <div>
              <p class="ck-card__title">Ingestion Activity</p>
              <p class="ck-card__sub">Recent knowledge sync jobs</p>
            </div>
            <a class="ck-btn ck-btn--secondary ck-btn--sm" routerLink="/app/knowledge/ingestions">View all</a>
          </div>

          @if (recentJobs.length > 0) {
            <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
              <table class="ck-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  @for (job of recentJobs.slice(0, 5); track job.id) {
                    <tr>
                      <td class="ck-table__cell--mono">{{ job.projectKey }}/{{ job.sourceKey }}</td>
                      <td>
                        <span class="ck-badge" [class]="ingestionBadgeClass(job.status)">
                          {{ job.status }}
                        </span>
                      </td>
                      <td class="ck-auto-010">
                        {{ job.createdAt | date: 'MMM d, HH:mm' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="ck-empty">
              <div class="ck-empty__icon">↻</div>
              <p class="ck-empty__title">No recent ingestions</p>
              <p class="ck-empty__sub">Sync knowledge sources to populate your bots.</p>
              <a class="ck-btn ck-btn--secondary" routerLink="/app/knowledge">Manage Sources</a>
            </div>
          }
        </div>

        <!-- Quick actions -->
        <div class="ck-card">
          <div class="ck-card__header">
            <p class="ck-card__title">Quick Actions</p>
          </div>
          <div class="ck-auto-138">
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/bots/new" >
              <span>+</span> Create new bot
            </a>
            @if (projects.length > 0) {
              <a class="ck-btn ck-btn--secondary ck-auto-139" [routerLink]="['/app/bots', projects[0].projectKey, 'test']" >
                <span>▷</span> Test bot playground
              </a>
            }
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/knowledge" >
              <span>≡</span> Add knowledge source
            </a>
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/conversations" >
              <span>◎</span> View conversations
            </a>
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/analytics" >
              <span>▣</span> Check analytics
            </a>
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/settings/members" >
              <span>◎</span> Invite team member
            </a>
            <a class="ck-btn ck-btn--secondary ck-auto-139" routerLink="/app/developers" >
              <span>⌗</span> Get embed snippet
            </a>
          </div>
        </div>

        <!-- Platform status -->
        <div class="ck-card">
          <div class="ck-card__header">
            <p class="ck-card__title">Platform Status</p>
          </div>
          <div class="ck-auto-021">
            <div class="ck-auto-140">
              <span class="ck-auto-141">API</span>
              <span class="ck-badge ck-badge--success"><span class="ck-dot"></span> Operational</span>
            </div>
            <div class="ck-auto-140">
              <span class="ck-auto-141">Widget CDN</span>
              <span class="ck-badge ck-badge--success"><span class="ck-dot"></span> Operational</span>
            </div>
            <div class="ck-auto-140">
              <span class="ck-auto-141">Ingest Worker</span>
              <span class="ck-badge ck-badge--success"><span class="ck-dot"></span> Operational</span>
            </div>
            <div class="ck-auto-140">
              <span class="ck-auto-141">Knowledge Search</span>
              <span class="ck-badge ck-badge--success"><span class="ck-dot"></span> Operational</span>
            </div>
          </div>
          <div class="ck-divider"></div>
          <p class="ck-auto-142">
            All systems nominal · Updated just now
          </p>
        </div>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  overview: { tenant: any; stats: Record<string, number>; recentJobs: IngestionItem[] } | null = null;
  projects: Project[] = [];
  recentJobs: IngestionItem[] = [];
  csat: SatisfactionStats | null = null;
  trends: AnalyticsTrends | null = null;

  /* chart state, derived once per load */
  series: DayPoint[] = [];
  weeks: number[] = [];
  weekMax = 1;
  spark = "";
  heat: HeatCell[][] = [];
  axisMax = 1;
  avgMessages = 0;
  totalMessages = 0;
  csatDist: number[] = [];
  csatMax = 1;
  shown = 0;
  pinned = 0;
  readonly arc = GAUGE_ARC;
  readonly ticks = GAUGE_TICKS;
  readonly weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  readonly dateLabel = shortDate;

  get shownDay(): DayPoint | undefined { return this.series[this.shown]; }
  get resolution(): number { return Math.round(this.trends?.resolutionRate ?? 0); }
  get knob() { return gaugePoint(this.resolution); }
  get syncShare(): number {
    const n = this.recentJobs.length;
    return n ? Math.round((this.recentJobs.filter((j) => j.status === "done").length / n) * 100) : 0;
  }
  get scoreNote(): [string, string] {
    const r = this.resolution;
    const handover = this.trends?.handoverRate;
    const tail = handover != null ? ` ${handover}% were handed to a person.` : "";
    if (r >= 85) return ["Bots are resolving most questions", `Keep sources fresh to hold the score.${tail}`];
    if (r >= 60) return ["Room to improve the answers", `Gaps in the knowledge base are the usual cause.${tail}`];
    return ["Many conversations need help", `Add or sync sources for the questions people ask.${tail}`];
  }
  get busiestLabel(): string {
    const top = [...this.series].sort((a, b) => b.messages - a.messages)[0];
    return top ? `Busiest day: ${shortDate(top.date)} with ${top.messages} messages.` : "No messages";
  }

  fmt(n: number | null | undefined): string {
    return n == null ? "—" : Math.round(n).toLocaleString("en-US");
  }

  barH(v: number, max: number, h: number): number {
    return max > 0 ? (Math.min(v, max) / max) * h : 0;
  }

  weekLabel(row: HeatCell[]): string {
    const first = row.find((c) => c.date);
    return first?.date ? shortDate(first.date) : "";
  }

  onBarKey(e: KeyboardEvent, i: number): void {
    const last = this.series.length - 1;
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (n < 0 || n > last) return;
    e.preventDefault();
    this.pinned = this.shown = n;
    ((e.currentTarget as HTMLElement).parentElement?.children[n] as HTMLElement | undefined)?.focus();
  }

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return "morning";
    if (h < 18) return "afternoon";
    return "evening";
  }

  get firstName(): string {
    const email = this.session.user()?.email ?? "";
    return email.split("@")[0];
  }

  constructor(
    readonly store: CockpitStore,
    readonly session: SessionStore,
    private readonly api: PortalApiService
  ) {
    effect(() => {
      const id = this.store.activeTenantId();
      if (id) this.loadData(id);
    });
  }

  async ngOnInit(): Promise<void> {
    const id = this.store.activeTenantId();
    if (id) await this.loadData(id);
  }

  private async loadData(tenantId: string): Promise<void> {
    [this.overview, this.projects] = await Promise.all([
      this.api.tenantOverview(tenantId),
      this.api.tenantProjects(tenantId),
    ]);
    this.recentJobs = this.overview?.recentJobs ?? [];
    // Load CSAT for first project (non-blocking)
    if (this.projects.length) {
      this.api.satisfactionStats(tenantId, this.projects[0].projectKey)
        .then((s) => {
          if (s.total <= 0) return;
          this.csat = s;
          this.csatDist = [1, 2, 3, 4, 5].map((k) => s.distribution[String(k)] ?? 0);
          this.csatMax = Math.max(1, ...this.csatDist);
        })
        .catch(() => {});
    }
    // Charts are optional: a failed trends call leaves their empty states
    this.api.analyticsTrends(tenantId, undefined, "30d")
      .then((t) => this.setTrends(t))
      .catch(() => this.setTrends(null));
  }

  private setTrends(t: AnalyticsTrends | null): void {
    this.trends = t;
    const s = t?.dailySeries ?? [];
    const msgs = s.map((d) => d.messages);
    this.series = s;
    this.totalMessages = msgs.reduce((a, b) => a + b, 0);
    this.avgMessages = s.length ? this.totalMessages / s.length : 0;
    this.axisMax = niceMax(Math.max(0, ...msgs));
    this.weeks = weekTotals(s);
    this.weekMax = Math.max(1, ...this.weeks);
    this.spark = sparkPath(msgs.slice(-14));
    this.heat = heatWeeks(s);
    this.shown = this.pinned = Math.max(0, s.length - 1);
  }

  csatColor(score: number): string {
    if (score >= 4) return "var(--ck-success, #10b981)";
    if (score >= 3) return "var(--ck-accent, #8b5cf6)";
    return "var(--ck-danger, #ef4444)";
  }

  statusBadgeClass(status?: string): string {
    switch (status) {
      case "active": return "ck-badge ck-badge--success";
      case "draft": return "ck-badge ck-badge--warning";
      case "disabled": return "ck-badge ck-badge--default";
      default: return "ck-badge ck-badge--success";
    }
  }

  ingestionBadgeClass(status: string): string {
    switch (status) {
      case "done": return "ck-badge ck-badge--success";
      case "running": return "ck-badge ck-badge--info";
      case "queued": return "ck-badge ck-badge--warning";
      case "failed": return "ck-badge ck-badge--danger";
      default: return "ck-badge ck-badge--default";
    }
  }
}
