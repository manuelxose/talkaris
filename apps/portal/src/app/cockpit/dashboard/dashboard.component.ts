import { Component, OnInit, PLATFORM_ID, effect, inject } from "@angular/core";
import { DatePipe, NgTemplateOutlet, isPlatformBrowser } from "@angular/common";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { SessionStore } from "../../core/session.store";
import { Project, IngestionItem, SatisfactionStats, AnalyticsTrends } from "../../core/models";
import {
  DayPoint, GAUGE_ARC, GAUGE_TICKS, HeatCell, emptyDays, heatWeeks, niceMax, shortDate, sparkPath, weekDelta, weekTotals,
} from "./dashboard-charts";
import { CkCountDirective, CkVarsDirective } from "./dashboard-directives";

type Period = "7d" | "30d" | "90d";
type Metric = "messages" | "answers" | "handovers";

const PERIODS: { id: Period; label: string; days: number }[] = [
  { id: "7d", label: "7 days", days: 7 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
];
const METRICS: { id: Metric; label: string }[] = [
  { id: "messages", label: "Messages" },
  { id: "answers", label: "Answers" },
  { id: "handovers", label: "Handovers" },
];
const DONUT_GAP = 1.4;

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [CkLoadErrorComponent, RouterModule, DatePipe, NgTemplateOutlet, CkVarsDirective, CkCountDirective],
  template: `
    <div class="ck-content ck-dash">
      <!-- page head: the title rises letter by letter, live bots on the right -->
      <div class="ck-dash-head">
        <h1 class="ck-dash-title" aria-label="Dashboard">
          <span class="ck-dash-title__mask" aria-hidden="true">
            @for (c of titleChars; track $index) {
              <span class="ck-dash-title__ch" [ckVars]="{ '--i': $index }">{{ c }}</span>
            }
          </span>
        </h1>
        <a class="ck-dash-live" routerLink="/app/bots" title="Bots answering on your sites right now">
          <span class="ck-dash-live__dot" aria-hidden="true"></span>
          <b [ckCount]="liveBots" [ckDuration]="900"></b>
          <span>{{ liveBots === 1 ? 'bot live' : 'bots live' }}</span>
        </a>
      </div>

      @if (loadError) {
        <ck-load-error message="Workspace data could not be loaded." (retry)="retry()" />
      }
      @if (trendsFailed) {
        <ck-load-error message="Activity charts could not be loaded." (retry)="retryTrends()" />
      }

      <div class="ck-dash-bar">
        <div class="ck-seg" role="tablist" aria-label="Period"
             [ckVars]="{ '--n': periods.length, '--i': periodIndex }" (keydown)="onSegKey($event, 'period')">
          <span class="ck-seg__pill" aria-hidden="true"></span>
          @for (p of periods; track p.id) {
            <button type="button" role="tab" class="ck-seg__btn" [class.is-on]="p.id === period"
                    [attr.aria-selected]="p.id === period" [attr.tabindex]="p.id === period ? 0 : -1"
                    (click)="setPeriod(p.id)">{{ p.label }}</button>
          }
        </div>
        <p class="ck-dash-range">
          <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
          {{ rangeLabel }}
        </p>
        <div class="ck-dash-actions">
          <a class="ck-dbtn" routerLink="/app/conversations">
            <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
            Conversations
          </a>
          <a class="ck-dbtn ck-dbtn--ink" routerLink="/app/bots/new">
            <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
            New bot
          </a>
        </div>
      </div>

      <ng-template #deltaTpl let-d let-note="note">
        @if (d != null) {
          <span class="ck-delta" [class.is-down]="d < 0">
            <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 7-7 7 7" /><path d="M12 19V5" /></svg>
            <span class="ck-sr">{{ d < 0 ? 'down' : 'up' }}</span>{{ pctAbs(d) }}
          </span>
          <span class="ck-dtile__vs">vs prior week</span>
        } @else {
          <span class="ck-dtile__vs">{{ note }}</span>
        }
      </ng-template>

      <div class="ck-dash-grid">
        <!-- key figures -->
        <section class="ck-dkpis" aria-label="Key figures">
          <article class="ck-dtile ck-dtile--1" [ckVars]="{ '--k': 0 }">
            <h2 class="ck-dtile__label">Messages
              <span class="ck-info" tabindex="0" role="note" aria-label="Messages your bots exchanged in the period" title="Messages your bots exchanged in the period">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <div class="ck-dtile__body">
              <div class="ck-dtile__figs">
                <p class="ck-dtile__value" [ckCount]="msgTotal" [ckDelay]="450" [ckDuration]="1300"></p>
                <p class="ck-dtile__meta"><ng-container *ngTemplateOutlet="deltaTpl; context: { $implicit: msgDelta, note: 'No prior week yet' }" /></p>
              </div>
              <span class="ck-minibars" aria-hidden="true">
                @for (w of msgWeeks; track $index; let last = $last) {
                  <span class="ck-minibars__well">
                    <span class="ck-minibars__fill" [class.is-on]="last" [ckVars]="{ '--v': frac(w, msgWeekMax) * 0.92, '--d': $index }"></span>
                  </span>
                }
              </span>
            </div>
            <a class="ck-dtile__more" routerLink="/app/analytics">See analytics</a>
          </article>

          <article class="ck-dtile ck-dtile--2" [ckVars]="{ '--k': 1 }">
            <h2 class="ck-dtile__label">Answers
              <span class="ck-info" tabindex="0" role="note" aria-label="Bot answers given without falling back" title="Bot answers given without falling back">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <div class="ck-dtile__body">
              <div class="ck-dtile__figs">
                <p class="ck-dtile__value" [ckCount]="resolvedTotal" [ckDelay]="450" [ckDuration]="1300"></p>
                <p class="ck-dtile__meta"><ng-container *ngTemplateOutlet="deltaTpl; context: { $implicit: resolvedDelta, note: fmt(conversations) + ' conversations in total' }" /></p>
              </div>
              <svg class="ck-spark" viewBox="0 0 84 40" aria-hidden="true">
                <defs>
                  <linearGradient id="ck-spark-g" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" class="ck-spark__s0" /><stop offset="1" class="ck-spark__s1" />
                  </linearGradient>
                </defs>
                <path class="ck-spark__area" [attr.d]="resSpark ? resSpark + ' L80 40 L4 40 Z' : null" />
                <path class="ck-spark__line" [attr.d]="resSpark" pathLength="1" />
                <circle class="ck-spark__dot" r="3.2" cx="80" [attr.cy]="resSparkEnd" />
              </svg>
            </div>
            <a class="ck-dtile__more" routerLink="/app/conversations">See conversations</a>
          </article>

          <article class="ck-dtile ck-dtile--3" [ckVars]="{ '--k': 2 }">
            <h2 class="ck-dtile__label">Knowledge sources
              <span class="ck-info" tabindex="0" role="note" aria-label="Sources your bots answer from; the ring shows recent syncs that finished" title="Sources your bots answer from; the ring shows recent syncs that finished">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <div class="ck-dtile__body">
              <div class="ck-dtile__figs">
                <p class="ck-dtile__value" [ckCount]="sources" [ckDelay]="450" [ckDuration]="1300"></p>
                <p class="ck-dtile__meta"><span class="ck-dtile__vs">{{ recentJobs.length }} recent syncs</span></p>
              </div>
              <span class="ck-ring" aria-hidden="true">
                <svg viewBox="0 0 44 44">
                  <circle class="ck-ring__track" cx="22" cy="22" r="17" />
                  <circle class="ck-ring__val" cx="22" cy="22" r="17" pathLength="100" [ckVars]="{ '--v': syncShare }" />
                </svg>
                <b [ckCount]="syncShare" [ckFormat]="fmtPctInt" [ckDelay]="450" [ckDuration]="1400"></b>
              </span>
            </div>
            <a class="ck-dtile__more" routerLink="/app/knowledge/ingestions">See syncs</a>
          </article>

          <article class="ck-dtile ck-dtile--4" [ckVars]="{ '--k': 3 }">
            <h2 class="ck-dtile__label">Handover rate
              <span class="ck-info" tabindex="0" role="note" aria-label="Share of conversations passed to a person" title="Share of conversations passed to a person">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <div class="ck-dtile__body">
              <div class="ck-dtile__figs">
                <p class="ck-dtile__value" [ckCount]="handover" [ckFormat]="fmtPct1" [ckDelay]="450" [ckDuration]="1300"></p>
                <p class="ck-dtile__meta"><span class="ck-dtile__vs">{{ fmt(handoverTotal) }} handed over</span></p>
              </div>
              <span class="ck-eq" aria-hidden="true">
                @for (v of handoverBars; track $index; let last = $last) {
                  <span class="ck-eq__well">
                    <span class="ck-eq__fill" [class.is-on]="last" [ckVars]="{ '--v': frac(v, handoverBarMax), '--d': $index }"></span>
                  </span>
                }
              </span>
            </div>
            <a class="ck-dtile__more" routerLink="/app/conversations/live">See contact requests</a>
          </article>
        </section>

        <!-- answered gauge -->
        <section class="ck-dpane ck-docean ck-dgauge" [ckVars]="{ '--l': 1 }" aria-label="Answered by the bot">
          <header class="ck-dhead">
            <h2 class="ck-dh2">Answered by the bot
              <span class="ck-info" tabindex="0" role="note" aria-label="Share of conversations with an answer without fallback and no contact request. Not confirmed by the visitor." title="Share of conversations with an answer without fallback and no contact request. Not confirmed by the visitor.">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
          </header>
          <div class="ck-gauge" [ckVars]="{ '--score': resolution ?? 0 }">
            <svg viewBox="0 0 240 136" role="img" [attr.aria-label]="resolution != null ? 'Answered by the bot: ' + resolution + ' percent' : 'No answered rate yet'">
              <defs>
                <linearGradient id="ck-gauge-g" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" class="ck-gauge__s0" /><stop offset=".55" class="ck-gauge__s1" /><stop offset="1" class="ck-gauge__s2" />
                </linearGradient>
              </defs>
              @for (t of ticks; track $index) {
                <line class="ck-gauge__tick" [class.is-lit]="resolution != null && t.at <= resolution" [ckVars]="{ '--i': $index }"
                      [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" />
              }
              <path class="ck-gauge__track" [attr.d]="arc" />
              <path class="ck-gauge__val" [attr.d]="arc" pathLength="100" />
              <g class="ck-gauge__knob">
                <circle class="ck-gauge__ring" cx="30" cy="125" r="10" />
                <circle class="ck-gauge__dot" cx="30" cy="125" r="4" />
              </g>
            </svg>
            <div class="ck-gauge__readout">
              <p class="ck-gauge__fig">
                <b [ckCount]="resolution" [ckDelay]="450" [ckDuration]="1700"></b>
                @if (handover != null) { <span class="ck-chip">{{ fmtPct1(handover) }} to people</span> }
              </p>
              <small>% of conversations</small>
            </div>
          </div>
          <div class="ck-dgauge__note" aria-live="polite">
            <h3>{{ scoreNote[0] }}</h3>
            <p>{{ scoreNote[1] }}</p>
          </div>
          <a class="ck-dlink" routerLink="/app/knowledge">
            Improve answers
            <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
          </a>
        </section>

        <!-- activity per day: a lens glides between days with its readout -->
        <section class="ck-dpane ck-dchart" [ckVars]="{ '--l': 2 }" aria-label="Activity per day">
          <header class="ck-dhead ck-dhead--wrap">
            <h2 class="ck-dh2">{{ metricLabel }} per day
              <span class="ck-info" tabindex="0" role="note" aria-label="Daily totals for the period. The dashed line is the daily average." title="Daily totals for the period. The dashed line is the daily average.">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <span class="ck-dfaint ck-dchart__total">{{ fmt(metricTotal) }} in the last {{ periodDays }} days</span>
            <div class="ck-seg ck-seg--sm ck-dhead__end" role="group" aria-label="Metric"
                 [ckVars]="{ '--n': metrics.length, '--i': metricIndex }" (keydown)="onSegKey($event, 'metric')">
              <span class="ck-seg__pill" aria-hidden="true"></span>
              @for (m of metrics; track m.id) {
                <button type="button" class="ck-seg__btn" [class.is-on]="m.id === metric" [attr.aria-pressed]="m.id === metric"
                        (click)="metric = m.id; recompute()">{{ m.label }}</button>
              }
            </div>
          </header>
          <div class="ck-chart" [class.is-entered]="entered"
               [ckVars]="{ '--n': series.length, '--i': shown, '--lv': frac(shownValue, axisMax), '--avg': frac(avgValue, axisMax), '--t': series.length > 1 ? shown / (series.length - 1) : 0.5 }">
            <div class="ck-chart__plot">
              <div class="ck-chart__grid" aria-hidden="true">
                @for (g of [0, 1, 2, 3, 4]; track g) {
                  <div class="ck-chart__gl" [ckVars]="{ '--i': g }"><i></i><span>{{ fmt(axisMax * (1 - g / 4)) }}</span></div>
                }
              </div>
              <div class="ck-chart__avg" aria-hidden="true"><span>avg {{ fmtShort(avgValue) }}</span></div>
              <div class="ck-chart__cols" role="group" [attr.aria-label]="metricLabel + ' per day. Use the arrow keys to read each day.'"
                   (mouseleave)="shown = pinned">
                <div class="ck-chart__lens" aria-hidden="true">
                  <span class="ck-chart__pill"><span class="ck-chart__lensfill"><i class="ck-chart__cap"></i></span></span>
                </div>
                @for (d of series; track d.date; let i = $index) {
                  <button type="button" class="ck-chart__col" [attr.tabindex]="i === pinned ? 0 : -1"
                          [attr.aria-label]="colLabel(d.date) + ': ' + val(d) + ' ' + metricLabel.toLowerCase()"
                          (mouseenter)="shown = i" (focus)="shown = i" (blur)="shown = pinned"
                          (click)="pinned = i; shown = i" (keydown)="onBarKey($event, i)">
                    <span class="ck-chart__pill">
                      <span class="ck-chart__fill" [ckVars]="{ '--v': frac(val(d), axisMax), '--d': i * stagger }"></span>
                    </span>
                    @if (i % labelStep === 0) {
                      <span class="ck-chart__x" [class.is-on]="i === shown">{{ tickLabel(d.date) }}</span>
                    }
                  </button>
                }
                @if (shownDay) {
                  <div class="ck-chart__tip" aria-hidden="true">
                    <div class="ck-chart__tipbox">
                      <p class="ck-chart__tiphead">{{ dateLabel(shownDay.date) }}</p>
                      <dl>
                        <div><dt>Messages</dt><dd [ckCount]="shownDay.messages" [ckDuration]="600"></dd></div>
                        <div><dt>Answers</dt><dd [ckCount]="shownDay.answers" [ckDuration]="600"></dd></div>
                        <div><dt>Handovers</dt><dd [ckCount]="shownDay.handovers" [ckDuration]="600"></dd></div>
                      </dl>
                    </div>
                  </div>
                }
              </div>
            </div>
            @if (shownDay) {
              <p class="ck-sr" aria-live="polite">{{ dateLabel(shownDay.date) }}: {{ val(shownDay) }} {{ metricLabel.toLowerCase() }}</p>
            }
          </div>
        </section>

        <!-- busy days -->
        <section class="ck-dpane ck-dheat" [ckVars]="{ '--l': 3 }" aria-label="Busy days">
          <header class="ck-dhead">
            <h2 class="ck-dh2">Busy days
              <span class="ck-info" tabindex="0" role="note" aria-label="Messages by weekday over the last five weeks" title="Messages by weekday over the last five weeks">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
            <div class="ck-dlegend ck-dhead__end" aria-hidden="true">
              <span>0</span>
              @for (l of [0, 1, 2, 3, 4]; track l) { <i class="ck-hcell" [attr.data-l]="l"></i> }
              <span>{{ fmt(heatMax) }}</span>
            </div>
          </header>
          <div class="ck-heat" role="img" [attr.aria-label]="busiestLabel">
            <span></span>
            @for (d of weekdays; track d) { <span class="ck-heat__day">{{ d }}</span> }
            @for (row of heat; track $index; let r = $index) {
              <span class="ck-heat__week">{{ weekLabel(row) }}</span>
              @for (c of row; track $index; let ci = $index) {
                <span class="ck-heat__slot">
                  <i class="ck-hcell" [attr.data-l]="c.level" [class.is-blank]="!c.date" [ckVars]="{ '--i': r * 7 + ci }">
                    @if (c.date) {
                      <span class="ck-hcell__tip"><b>{{ fmt(c.messages) }} messages</b><span>{{ dateLabel(c.date) }}</span></span>
                    }
                  </i>
                </span>
              }
            }
          </div>
        </section>

        <!-- ratings -->
        <section class="ck-dpane ck-ddonut" [ckVars]="{ '--l': 4 }" aria-label="Ratings">
          <header class="ck-dhead">
            <h2 class="ck-dh2">Ratings
              <span class="ck-info" tabindex="0" role="note" aria-label="Scores visitors gave your first bot" title="Scores visitors gave your first bot">
                <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
              </span>
            </h2>
          </header>
          <div class="ck-donut">
            <div class="ck-donut__text">
              <p class="ck-dbig" [ckCount]="csat?.total ?? 0" [ckDelay]="800" [ckDuration]="1300"></p>
              <p class="ck-dfaint ck-donut__sub">{{ csat ? 'avg ' + csat.avg.toFixed(1) + ' of 5' : ratingsEmptyLabel }}</p>
              <ul class="ck-donut__legend">
                @for (p of ratingParts; track p.label; let i = $index) {
                  <li>
                    <button type="button" class="ck-donut__row" [class.is-dim]="donutFocus >= 0 && donutFocus !== i"
                            [attr.aria-pressed]="donutFocus === i" [attr.aria-label]="p.label + ': ' + p.value"
                            (mouseenter)="donutFocus = i" (mouseleave)="donutFocus = -1"
                            (focus)="donutFocus = i" (blur)="donutFocus = -1"
                            (click)="donutFocus = donutFocus === i ? -1 : i">
                      <i class="ck-donut__key" [attr.data-c]="i + 1"></i>
                      <span>{{ p.label }}</span>
                      <b [ckCount]="p.value" [ckDelay]="800" [ckDuration]="1100"></b>
                    </button>
                  </li>
                }
              </ul>
            </div>
            <div class="ck-donut__ring">
              <svg viewBox="0 0 160 160" role="img" aria-label="Ratings by score">
                <circle class="ck-donut__track" cx="80" cy="80" r="62" />
                @for (s of ratingSegs; track $index; let i = $index) {
                  <circle class="ck-donut__seg" [attr.data-c]="i + 1" cx="80" cy="80" r="62" pathLength="100"
                          [class.is-dim]="donutFocus >= 0 && donutFocus !== i" [class.is-on]="donutFocus === i"
                          [attr.stroke-dasharray]="s.len + ' 200'" [ckVars]="{ '--s': s.start, '--k': i }"
                          (mouseenter)="donutFocus = i" (mouseleave)="donutFocus = -1" />
                }
              </svg>
              <div class="ck-donut__center">
                <b [ckCount]="centerPct" [ckFormat]="fmtPctInt" [ckDuration]="600"></b>
                <small>{{ centerLabel }}</small>
              </div>
            </div>
          </div>
        </section>

        <!-- bots -->
        <section class="ck-dpane ck-dlist ck-dbots" [ckVars]="{ '--l': 5 }" aria-label="Bots">
          <header class="ck-dhead ck-dlist__head">
            <h2 class="ck-dh2">Bots</h2>
            <span class="ck-dfaint">{{ projects.length }} assistants</span>
            <a class="ck-dbtn ck-dbtn--sm ck-dhead__end" routerLink="/app/bots">View all</a>
          </header>
          @if (projects.length > 0) {
            <div class="ck-dtable-wrap" tabindex="0" role="region" aria-label="Bots table">
              <table class="ck-dtable">
                <thead><tr><th scope="col">Bot</th><th scope="col">Key</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  @for (bot of projects.slice(0, 5); track bot.id) {
                    <tr [ckVars]="{ '--i': $index }">
                      <td><span class="ck-dname"><span class="ck-dav" aria-hidden="true">{{ initials(bot.botName) }}</span><b>{{ bot.botName }}</b></span></td>
                      <td class="ck-dtable__mono">{{ bot.projectKey }}</td>
                      <td><span class="ck-dstatus" [attr.data-s]="bot.status ?? 'active'"><i></i>{{ statusLabel(bot.status) }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="ck-dempty">
              <b>No bots yet</b>
              <span>Create your first assistant to get started</span>
              <a class="ck-dbtn ck-dbtn--ink" routerLink="/app/bots/new">Create bot</a>
            </div>
          }
        </section>

        <!-- ingestion activity -->
        <section class="ck-dpane ck-dlist ck-dsyncs" [ckVars]="{ '--l': 6 }" aria-label="Ingestion activity">
          <header class="ck-dhead ck-dlist__head">
            <h2 class="ck-dh2">Ingestion activity</h2>
            <a class="ck-dbtn ck-dbtn--sm ck-dhead__end" routerLink="/app/knowledge/ingestions">View all</a>
          </header>
          @if (recentJobs.length > 0) {
            <div class="ck-dtable-wrap" tabindex="0" role="region" aria-label="Ingestion table">
              <table class="ck-dtable">
                <thead><tr><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Date</th></tr></thead>
                <tbody>
                  @for (job of recentJobs.slice(0, 5); track job.id) {
                    <tr [ckVars]="{ '--i': $index }">
                      <td class="ck-dtable__mono">{{ job.projectKey }}/{{ job.sourceKey }}</td>
                      <td><span class="ck-dstatus" [attr.data-s]="job.status"><i></i>{{ job.status }}</span></td>
                      <td class="ck-dtable__muted">{{ job.createdAt | date: 'MMM d, HH:mm' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="ck-dempty">
              <b>No recent ingestions</b>
              <span>Sync knowledge sources to feed your bots</span>
              <a class="ck-dbtn" routerLink="/app/knowledge">Manage sources</a>
            </div>
          }
        </section>

        <!-- quick actions -->
        <section class="ck-dpane ck-dlist ck-dquick" [ckVars]="{ '--l': 7 }" aria-label="Quick actions">
          <header class="ck-dhead ck-dlist__head"><h2 class="ck-dh2">Quick actions</h2></header>
          <ul class="ck-drows">
            @for (a of quickActions; track a.label) {
              <li>
                <a class="ck-drow" [routerLink]="a.link">
                  <span>{{ a.label }}</span>
                  <svg class="ck-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
                </a>
              </li>
            }
          </ul>
        </section>

        <!-- platform status -->
        <section class="ck-dpane ck-dlist ck-dplatform" [ckVars]="{ '--l': 8 }" aria-label="Platform status">
          <header class="ck-dhead ck-dlist__head"><h2 class="ck-dh2">Platform status</h2></header>
          <ul class="ck-drows">
            <li class="ck-drow ck-drow--static">
              <span>API</span>
              <span class="ck-dstatus" [attr.data-s]="apiStatus[0]"><i></i>{{ apiStatus[1] }}</span>
            </li>
            @for (s of unmonitored; track s) {
              <li class="ck-drow ck-drow--static">
                <span>{{ s }}</span>
                <span class="ck-dstatus" data-s="unknown"><i></i>Not monitored</span>
              </li>
            }
          </ul>
          <p class="ck-dfaint ck-dplatform__foot">{{ apiCheckedAt ? 'API checked ' + (apiCheckedAt | date: 'shortTime') + ' by this page' : 'Checking the API…' }}</p>
        </section>
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  overview: { tenant: any; stats: Record<string, number>; recentJobs: IngestionItem[] } | null = null;
  projects: Project[] = [];
  recentJobs: IngestionItem[] = [];
  csat: SatisfactionStats | null = null;
  // A failed CSAT request must not read as "no ratings" (M2.3).
  csatFailed = false;
  loadError = false;
  trendsFailed = false;
  trends: AnalyticsTrends | null = null;

  readonly periods = PERIODS;
  readonly metrics = METRICS;
  readonly titleChars = [..."Dashboard"];
  readonly weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  // M2.4: only the API is measured (this page's own workspace requests); the rest has no health signal yet.
  readonly unmonitored = ["Widget CDN", "Ingest worker", "Knowledge search"];
  apiCheckedAt: Date | null = null;
  get apiStatus(): [string, string] {
    if (!this.apiCheckedAt) return ["queued", "Checking"];
    return this.loadError ? ["failed", "Not responding"] : ["active", "Responding"];
  }
  readonly arc = GAUGE_ARC;
  readonly ticks = GAUGE_TICKS;
  readonly dateLabel = shortDate;
  readonly fmtPctInt = (n: number) => `${Math.round(n)}%`;
  readonly fmtPct1 = (n: number) => `${n.toFixed(1)}%`;

  period: Period = "30d";
  metric: Metric = "messages";
  entered = false;
  private tenantId: string | null = null;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  /* derived once per load or metric change */
  series: DayPoint[] = emptyDays(30);
  axisMax = 4;
  avgValue = 0;
  metricTotal = 0;
  labelStep = 5;
  stagger = 1;
  shown = 29;
  pinned = 29;
  msgTotal = 0;
  msgDelta: number | null = null;
  msgWeeks: number[] = [0, 0, 0];
  msgWeekMax = 1;
  resolvedTotal = 0;
  resolvedDelta: number | null = null;
  resSpark = sparkPath(Array(8).fill(0));
  resSparkEnd = 34;
  handoverTotal = 0;
  handoverBars: number[] = [];
  handoverBarMax = 1;
  heat: HeatCell[][] = [];
  heatMax = 0;
  donutFocus = -1;

  get periodIndex(): number { return PERIODS.findIndex((p) => p.id === this.period); }
  get periodDays(): number { return PERIODS[this.periodIndex].days; }
  get metricIndex(): number { return METRICS.findIndex((m) => m.id === this.metric); }
  get metricLabel(): string { return METRICS[this.metricIndex].label; }
  get shownDay(): DayPoint | undefined { return this.series[this.shown]; }
  get shownValue(): number { return this.shownDay ? this.val(this.shownDay) : 0; }
  get liveBots(): number { return this.projects.filter((p) => (p.status ?? "active") === "active").length; }
  get conversations(): number { return this.overview?.stats?.["conversations"] ?? 0; }
  get sources(): number | null { return this.overview ? this.overview.stats?.["sources"] ?? 0 : null; }
  get resolution(): number | null { return this.trends?.answeredRate != null ? Math.round(this.trends.answeredRate) : null; }
  get handover(): number | null { return this.trends?.handoverRate ?? null; }
  get rangeLabel(): string {
    const last = this.series[this.series.length - 1];
    return last ? `Last ${this.periodDays} days, to ${shortDate(last.date)}` : `Last ${this.periodDays} days`;
  }
  get syncShare(): number {
    const n = this.recentJobs.length;
    return n ? Math.round((this.recentJobs.filter((j) => j.status === "done").length / n) * 100) : 0;
  }
  get scoreNote(): [string, string] {
    const r = this.resolution;
    if (r == null && this.trendsFailed) return ["Rate unavailable", "Activity data could not be loaded."];
    if (r == null) return ["No rate yet", "It appears once your bots have had conversations in the period."];
    if (r >= 85) return ["Bots answer most questions", "Keep sources in sync to hold the rate."];
    if (r >= 60) return ["Room to improve the answers", "Gaps in the knowledge base are the usual cause."];
    return ["Many conversations need a person", "Add or sync sources for the questions people ask."];
  }
  get busiestLabel(): string {
    const top = [...this.series].sort((a, b) => b.messages - a.messages)[0];
    return top && top.messages > 0 ? `Busiest day: ${shortDate(top.date)} with ${top.messages} messages.` : "No messages in the last five weeks.";
  }
  get ratingParts(): { label: string; value: number }[] {
    const d = this.csat?.distribution ?? {};
    return [5, 4, 3, 2, 1].map((k) => ({ label: k === 1 ? "1 star" : `${k} stars`, value: d[String(k)] ?? 0 }));
  }
  get ratingSegs(): { start: number; len: number }[] {
    const parts = this.ratingParts;
    const total = parts.reduce((s, p) => s + p.value, 0);
    let acc = 0;
    return parts.map((p) => {
      const len = total ? (p.value / total) * 100 : 0;
      const seg = { start: acc + DONUT_GAP / 2, len: Math.max(0, len - DONUT_GAP) };
      acc += len;
      return seg;
    });
  }
  private get donutIndex(): number {
    if (this.donutFocus >= 0) return this.donutFocus;
    const parts = this.ratingParts;
    return parts.reduce((b, p, i) => (p.value > parts[b].value ? i : b), 0);
  }
  get centerPct(): number | null {
    const total = this.csat?.total ?? 0;
    return total ? (this.ratingParts[this.donutIndex].value / total) * 100 : null;
  }
  get centerLabel(): string { return this.csat?.total ? this.ratingParts[this.donutIndex].label : this.ratingsEmptyLabel; }
  get ratingsEmptyLabel(): string { return this.csatFailed ? "Ratings unavailable" : "No ratings yet"; }

  readonly quickActions: { label: string; link: string | string[] }[] = [
    { label: "Create a bot", link: "/app/bots/new" },
    { label: "Add a knowledge source", link: "/app/knowledge" },
    { label: "Review conversations", link: "/app/conversations" },
    { label: "Check analytics", link: "/app/analytics" },
    { label: "Invite a team member", link: "/app/settings/members" },
    { label: "Get the embed snippet", link: "/app/developers" },
  ];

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
    // the lens and its readout arrive after the bars have grown
    if (this.browser) setTimeout(() => (this.entered = true), 1500);
  }

  val(d: DayPoint): number { return d[this.metric]; }
  frac(v: number, max: number): number { return max > 0 ? Math.min(1, Math.max(0, v / max)) : 0; }
  fmt(n: number | null | undefined): string { return n == null ? "—" : Math.round(n).toLocaleString("en-US"); }
  fmtShort(n: number): string { return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n >= 10 ? String(Math.round(n)) : n.toFixed(1); }
  pctAbs(d: number): string { return `${Math.abs(d * 100).toFixed(1)}%`; }
  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
  }
  statusLabel(s?: string): string { return s === "draft" ? "Draft" : s === "disabled" ? "Disabled" : "Active"; }
  // The accessible name must contain the visible tick text (WCAG 2.5.3).
  colLabel(iso: string): string {
    const tick = this.tickLabel(iso), date = this.dateLabel(iso);
    return tick === date ? date : `${tick}, ${date}`;
  }
  tickLabel(iso: string): string {
    return this.series.length <= 7
      ? new Date(iso).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })
      : shortDate(iso);
  }
  weekLabel(row: HeatCell[]): string {
    const first = row.find((c) => c.date);
    return first?.date ? shortDate(first.date) : "";
  }

  setPeriod(p: Period): void {
    if (p === this.period) return;
    this.period = p;
    if (this.tenantId) this.loadTrends(this.tenantId);
  }

  onSegKey(e: KeyboardEvent, which: "period" | "metric"): void {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    const list = which === "period" ? PERIODS : METRICS;
    const n = ((which === "period" ? this.periodIndex : this.metricIndex) + step + list.length) % list.length;
    if (which === "period") this.setPeriod(PERIODS[n].id);
    else { this.metric = METRICS[n].id; this.recompute(); }
    ((e.currentTarget as HTMLElement).querySelectorAll("button")[n] as HTMLElement | undefined)?.focus();
  }

  onBarKey(e: KeyboardEvent, i: number): void {
    const last = this.series.length - 1;
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (n < 0 || n > last) return;
    e.preventDefault();
    this.pinned = this.shown = n;
    const cols = (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>(".ck-chart__col");
    cols?.[n]?.focus();
  }

  retry(): void {
    if (this.tenantId) void this.loadData(this.tenantId);
  }

  private async loadData(tenantId: string): Promise<void> {
    this.tenantId = tenantId;
    this.loadError = false;
    this.csatFailed = false;
    try {
      [this.overview, this.projects] = await Promise.all([
        this.api.tenantOverview(tenantId),
        this.api.tenantProjects(tenantId),
      ]);
    } catch {
      this.loadError = true;
      return;
    } finally {
      this.apiCheckedAt = new Date();
    }
    this.recentJobs = this.overview?.recentJobs ?? [];
    // Load CSAT for first project (non-blocking)
    if (this.projects.length) {
      this.api.satisfactionStats(tenantId, this.projects[0].projectKey)
        .then((s) => { if (s.total > 0) this.csat = s; })
        .catch(() => { this.csatFailed = true; });
    }
    this.loadTrends(tenantId);
  }

  // A failed trends call still draws an empty period, but says the data is missing.
  retryTrends(): void {
    if (this.tenantId) this.loadTrends(this.tenantId);
  }

  private loadTrends(tenantId: string): void {
    const period = this.period;
    this.trendsFailed = false;
    this.api.analyticsTrends(tenantId, undefined, period)
      .then((t) => { if (period === this.period) this.setTrends(t); })
      .catch(() => { if (period === this.period) { this.trendsFailed = true; this.setTrends(null); } });
  }

  private setTrends(t: AnalyticsTrends | null): void {
    this.trends = t;
    this.series = t?.dailySeries?.length ? t.dailySeries : emptyDays(this.periodDays);
    this.shown = this.pinned = this.series.length - 1;
    this.recompute();
  }

  recompute(): void {
    const s = this.series;
    const pick = (k: Metric) => s.map((d) => d[k]);
    const values = pick(this.metric);
    this.metricTotal = values.reduce((a, b) => a + b, 0);
    this.avgValue = s.length ? this.metricTotal / s.length : 0;
    this.axisMax = niceMax(Math.max(0, ...values));
    this.labelStep = Math.max(1, Math.ceil(s.length / 10));
    this.stagger = Math.min(1, 12 / Math.max(1, s.length));

    const msgs = pick("messages");
    const res = pick("answers");
    const hand = pick("handovers");
    this.msgTotal = msgs.reduce((a, b) => a + b, 0);
    this.msgDelta = weekDelta(msgs);
    this.msgWeeks = weekTotals(s, "messages", 3);
    this.msgWeekMax = Math.max(1, ...this.msgWeeks);
    this.resolvedTotal = res.reduce((a, b) => a + b, 0);
    this.resolvedDelta = weekDelta(res);
    this.resSpark = sparkPath(res.slice(-8));
    this.resSparkEnd = Number(this.resSpark.split(" ").pop() ?? 34);
    this.handoverTotal = hand.reduce((a, b) => a + b, 0);
    this.handoverBars = hand.slice(-10);
    this.handoverBarMax = Math.max(1, ...this.handoverBars);
    const recent = s.slice(-35);
    this.heat = heatWeeks(recent);
    this.heatMax = Math.max(0, ...recent.map((d) => d.messages));
  }
}
