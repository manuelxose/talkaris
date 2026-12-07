import { Component, OnInit, effect } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { LeadItem } from "../../core/models";
import { DatePipe } from "@angular/common";
import { CkIconComponent } from "../shell/ck-icon.component";

@Component({
  selector: "app-leads",
  standalone: true,
  imports: [CkLoadErrorComponent, CkIconComponent, DatePipe, RouterModule, FormsModule],
  template: `
    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Leads</h1>
          <p class="ck-page-header__sub">Contacts captured through bot conversations</p>
        </div>
        <div class="ck-page-header__actions">
          <span class="ck-badge ck-badge--default">{{ leads.length }} total</span>
        </div>
      </div>

      <div class="ck-toolbar">
        <select class="ck-select ck-auto-157" [(ngModel)]="filterStatus" aria-label="Filter by status">
          <option value="">All status</option>
          <option value="delivered">Delivered</option>
          <option value="failed">Failed</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      } @else if (loading) {
        <div class="ck-card">
          @for (i of [1,2,3,4]; track i) {
            <div class="ck-skeleton ck-auto-036"></div>
          }
        </div>
      } @else if (filtered.length > 0) {
        <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
          <table class="ck-table">
            <thead>
              <tr>
                <th>Lead ID</th>
                <th>Bot</th>
                <th>Delivery</th>
                <th>Data</th>
                <th>Captured</th>
              </tr>
            </thead>
            <tbody>
              @for (lead of filtered; track lead.id) {
                <tr>
                  <td class="ck-table__cell--mono ck-auto-147">{{ lead.id.slice(0, 8) }}…</td>
                  <td><span class="ck-badge ck-badge--accent">{{ lead.projectKey ?? lead.projectId }}</span></td>
                  <td>
                    <span class="ck-badge" [class]="statusBadge(lead.deliveryStatus)">
                      <span class="ck-dot"></span>
                      {{ lead.deliveryStatus }}
                    </span>
                  </td>
                  <td>
                    @if (lead.payload) {
                      <div class="ck-auto-174">
                        @for (key of payloadKeys(lead.payload); track key) {
                          <span>{{ key }}: {{ lead.payload[key] }}</span>
                          &nbsp;&nbsp;
                        }
                      </div>
                    }
                  </td>
                  <td class="ck-auto-010">
                    {{ lead.createdAt | date: 'MMM d, HH:mm' }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="ck-card">
          <div class="ck-empty">
            <ck-icon class="ck-empty__icon" name="leads" />
            <p class="ck-empty__title">No leads yet</p>
            <p class="ck-empty__sub">
              Leads captured from bot conversations will appear here. Configure a CTA in your bot to start capturing leads.
            </p>
            <a class="ck-btn ck-btn--secondary" routerLink="/app/bots">Configure Bots</a>
          </div>
        </div>
      }
    </div>
  `,
})
export class LeadsComponent implements OnInit {
  loadError = false;
  leads: LeadItem[] = [];
  loading = true;
  filterStatus = "";

  get filtered(): LeadItem[] {
    return this.leads.filter((l) => !this.filterStatus || l.deliveryStatus === this.filterStatus);
  }

  constructor(
    private readonly store: CockpitStore,
    private readonly api: PortalApiService
  ) {
    effect(() => {
      const id = this.store.activeTenantId();
      if (id) this.load(id);
    });
  }

  async ngOnInit(): Promise<void> {
    const id = this.store.activeTenantId();
    if (id) await this.load(id);
  }

  retry(): void {
    const id = this.store.activeTenantId();
    if (id) void this.load(id);
  }

  private async load(tenantId: string): Promise<void> {
    this.loading = true;
    this.loadError = false;
    try {
      this.leads = await this.api.tenantLeads(tenantId);
    } catch {
      this.loadError = true;
    } finally {
      this.loading = false;
    }
  }

  payloadKeys(payload: Record<string, unknown>): string[] {
    return Object.keys(payload).slice(0, 3);
  }

  statusBadge(status: string): string {
    switch (status) {
      case "delivered": return "ck-badge ck-badge--success";
      case "failed": return "ck-badge ck-badge--danger";
      case "pending": return "ck-badge ck-badge--warning";
      default: return "ck-badge ck-badge--default";
    }
  }
}
