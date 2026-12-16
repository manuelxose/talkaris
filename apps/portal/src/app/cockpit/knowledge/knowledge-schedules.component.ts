import { Component, OnInit, effect } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { IngestionSchedule, SourceItem } from "../../core/models";

@Component({
  selector: "app-knowledge-schedules",
  standalone: true,
  imports: [CkLoadErrorComponent, RouterModule, FormsModule],
  template: `
    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Ingestion Schedules</h1>
          <p class="ck-page-header__sub">Automatically re-crawl knowledge sources on a schedule</p>
        </div>
        <div class="ck-page-header__actions">
          <a class="ck-btn ck-btn--secondary ck-btn--sm" routerLink="/app/knowledge">Sources</a>
          <a class="ck-btn ck-btn--secondary ck-btn--sm" routerLink="/app/knowledge/ingestions">Jobs</a>
          <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="createOpen = !createOpen">+ New Schedule</button>
        </div>
      </div>

      @if (createOpen) {
        <div class="ck-card ck-auto-019">
          <p class="ck-card__title ck-auto-033">New Schedule</p>
          <div class="ck-auto-165">
            <input class="ck-input" placeholder="Schedule name" [(ngModel)]="form.name" aria-label="Schedule name" />
            <div>
              <p class="ck-auto-166">Cron expression</p>
              <input class="ck-input ck-auto-078" placeholder="0 2 * * *  (daily at 2am)" [(ngModel)]="form.cronExpr" aria-label="Cron expression"  />
              <div class="ck-auto-167">
                @for (preset of cronPresets; track preset.label) {
                  <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-147" (click)="form.cronExpr = preset.value">{{ preset.label }}</button>
                }
              </div>
            </div>
            <div>
              <p class="ck-auto-166">Timezone</p>
              <input class="ck-input ck-auto-078" placeholder="Europe/Madrid" [(ngModel)]="form.timezone" aria-label="Timezone" />
            </div>
            <div>
              <p class="ck-auto-166">Sources to include</p>
              @for (src of sources; track src.id) {
                <label class="ck-auto-168">
                  <input type="checkbox" [checked]="form.sourceIds.includes(src.id)" (change)="toggleSource(src.id)" />
                  {{ src.sourceKey ?? src.source_key }} <span class="ck-badge ck-badge--accent ck-auto-135">{{ src.projectKey }}</span>
                </label>
              }
            </div>
            @if (createError) { <div class="ck-alert ck-alert--danger" role="alert">{{ createError }}</div> }
            <div class="ck-auto-169">
              <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="create()" [disabled]="creating || !form.name || !form.cronExpr || !form.timezone || !form.sourceIds.length">
                {{ creating ? 'Creating…' : 'Create Schedule' }}
              </button>
              <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="createOpen = false">Cancel</button>
            </div>
          </div>
        </div>
      }

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      }
      @if (actionError) { <div class="ck-alert ck-alert--danger" role="alert">{{ actionError }}</div> }
      <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
        <table class="ck-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Cron</th>
              <th>Sources</th>
              <th>Status</th>
              <th>Last Run</th>
              <th>Next Run</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (s of schedules; track s.id) {
              <tr>
                <td class="ck-auto-170">{{ s.name }}</td>
                <td><code class="ck-auto-171">{{ s.cronExpr }}</code> <span class="ck-auto-171">{{ s.timezone }}</span></td>
                <td class="ck-auto-171">{{ s.sourceIds.length }} source{{ s.sourceIds.length !== 1 ? 's' : '' }}</td>
                <td>
                  <span class="ck-badge" [class]="s.active ? 'ck-badge--success' : 'ck-badge--default'">
                    {{ s.active ? 'Active' : 'Paused' }}
                  </span>
                </td>
                <td class="ck-auto-171">{{ fmtDate(s.lastRunAt, s.timezone) }}</td>
                <td class="ck-auto-171">{{ fmtDate(s.nextRunAt, s.timezone) }}</td>
                <td>
                  <div class="ck-auto-079">
                    <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="toggle(s)">{{ s.active ? 'Pause' : 'Enable' }}</button>
                    <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-106" (click)="remove(s)">Delete</button>
                  </div>
                </td>
              </tr>
            } @empty { @if (!loadError) {
              <tr><td colspan="7" class="ck-auto-137">No schedules configured</td></tr> }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class KnowledgeSchedulesComponent implements OnInit {
  loadError = false;
  schedules: IngestionSchedule[] = [];
  sources: SourceItem[] = [];
  createOpen = false;
  creating = false;
  createError = "";
  actionError = "";
  form = this.emptyForm();
  readonly cronPresets = [
    { label: "Hourly", value: "0 * * * *" },
    { label: "Daily 2am", value: "0 2 * * *" },
    { label: "Weekly Mon", value: "0 2 * * 1" },
  ];

  constructor(readonly store: CockpitStore, private readonly api: PortalApiService) {
    effect(() => {
      const id = this.store.activeTenantId();
      if (id) this.load(id);
    });
  }

  ngOnInit(): void {}

  retry(): void {
    const id = this.store.activeTenantId();
    if (id) void this.load(id);
  }

  private async load(tenantId: string): Promise<void> {
    this.loadError = false;
    try {
      const [schedules, sourcesResp] = await Promise.all([
        this.api.listSchedules(tenantId),
        this.api.tenantSources(tenantId),
      ]);
      this.schedules = schedules;
      this.sources = sourcesResp;
    } catch {
      this.loadError = true;
    }
  }

  toggleSource(id: string): void {
    const idx = this.form.sourceIds.indexOf(id);
    if (idx >= 0) this.form.sourceIds.splice(idx, 1);
    else this.form.sourceIds.push(id);
  }

  async create(): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    this.creating = true;
    this.createError = "";
    try {
      const created = await this.api.createSchedule(id, { name: this.form.name, sourceIds: this.form.sourceIds, cronExpr: this.form.cronExpr, timezone: this.form.timezone });
      this.schedules.unshift(created);
      this.createOpen = false;
      this.form = this.emptyForm();
    } catch (error) {
      this.createError = this.failure(error, "create the schedule");
    } finally {
      this.creating = false;
    }
  }

  async toggle(s: IngestionSchedule): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    this.actionError = "";
    try {
      const updated = await this.api.updateSchedule(id, s.id, { active: !s.active });
      const idx = this.schedules.findIndex((x) => x.id === s.id);
      if (idx >= 0) this.schedules[idx] = updated;
    } catch (error) {
      this.actionError = this.failure(error, `${s.active ? "pause" : "enable"} "${s.name}"`);
    }
  }

  async remove(s: IngestionSchedule): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !confirm(`Delete schedule "${s.name}"?`)) return;
    await this.api.deleteSchedule(id, s.id);
    this.schedules = this.schedules.filter((x) => x.id !== s.id);
  }

  fmtDate(iso: string | null, timeZone: string): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(undefined, { timeZone, dateStyle: "short", timeStyle: "short" });
  }

  private emptyForm() {
    return { name: "", cronExpr: "", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", sourceIds: [] as string[] };
  }

  private failure(error: unknown, action: string): string {
    const body = (error as { error?: { code?: string; message?: string } }).error;
    if (body?.code === "INVALID_CRON" || body?.code === "INVALID_TIMEZONE" || body?.code === "INVALID_SOURCES") return body.message ?? body.code;
    return `Could not ${action}. Try again.`;
  }
}
