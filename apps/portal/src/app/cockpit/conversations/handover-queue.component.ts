import { Component, OnInit, effect } from "@angular/core";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { HandoverQueueItem } from "../../core/models";

@Component({
  selector: "app-handover-queue",
  standalone: true,
  imports: [CkLoadErrorComponent, RouterModule],
  template: `
    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Contact requests</h1>
          <p class="ck-page-header__sub">
            {{ items.length }} {{ filterStatus }} request{{ items.length !== 1 ? 's' : '' }}
          </p>
        </div>
        <div class="ck-page-header__actions">
          <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="setStatus('pending')" [class.is-active]="filterStatus === 'pending'">Pending</button>
          <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="setStatus('assigned')" [class.is-active]="filterStatus === 'assigned'">Assigned</button>
          <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="setStatus('closed')" [class.is-active]="filterStatus === 'closed'">Closed</button>
          <button class="ck-btn ck-btn--secondary ck-btn--sm" (click)="load()">Refresh</button>
        </div>
      </div>

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      }
      <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
        <table class="ck-table">
          <thead>
            <tr>
              <th>Conversation</th>
              <th>Bot</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Requested</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (item of items; track item.id) {
              <tr>
                <td>
                  <a [routerLink]="['/app/conversations', item.conversationId]"
                     class="ck-table__cell--mono ck-auto-134">
                    {{ item.conversationId.slice(0, 8) }}…
                  </a>
                </td>
                <td class="ck-auto-062">
                  <span class="ck-badge ck-badge--accent ck-auto-135">{{ item.projectKey }}</span>
                  {{ item.botName }}
                </td>
                <td class="ck-auto-136">
                  {{ item.reason ?? '—' }}
                  @if (item.contactEmail) {
                    <div><a [href]="'mailto:' + item.contactEmail">{{ item.contactEmail }}</a></div>
                  } @else {
                    <div class="ck-auto-077">No contact email left yet</div>
                  }
                </td>
                <td>
                  <span class="ck-badge" [class]="statusBadge(item.status)">
                    <span class="ck-dot"></span>
                    {{ item.status }}
                  </span>
                  @if (item.claimedAt) {
                    <div class="ck-auto-077">Claimed by {{ item.claimedByEmail ?? 'removed user' }} · {{ fmtDate(item.claimedAt) }}</div>
                  }
                  @if (item.resolvedAt) {
                    <div class="ck-auto-077">Closed by {{ item.resolvedByEmail ?? 'removed user' }} · {{ fmtDate(item.resolvedAt) }}</div>
                  }
                </td>
                <td class="ck-auto-077">{{ fmtDate(item.createdAt) }}</td>
                <td>
                  <div class="ck-auto-102">
                    @if (item.status === 'pending') {
                      <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="claim(item)" [disabled]="busy[item.id]">
                        Claim
                      </button>
                    }
                    @if (item.status === 'assigned') {
                      <button class="ck-btn ck-btn--secondary ck-btn--sm" (click)="resolve(item)" [disabled]="busy[item.id]">
                        Resolve
                      </button>
                    }
                    <a [routerLink]="['/app/conversations', item.conversationId]" class="ck-btn ck-btn--ghost ck-btn--sm">View</a>
                  </div>
                </td>
              </tr>
            } @empty { @if (!loadError) {
              <tr>
                <td colspan="6" class="ck-auto-137">
                  No {{ filterStatus }} contact requests
                </td>
              </tr> }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class HandoverQueueComponent implements OnInit {
  loadError = false;
  items: HandoverQueueItem[] = [];
  filterStatus = "pending";
  busy: Record<string, boolean> = {};

  constructor(readonly store: CockpitStore, private readonly api: PortalApiService) {
    effect(() => {
      const id = this.store.activeTenantId();
      if (id) this.load();
    });
  }

  ngOnInit(): void {}

  setStatus(status: string): void {
    this.filterStatus = status;
    this.load();
  }

  retry(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loadError = false;
    try {
      const id = this.store.activeTenantId();
      if (!id) return;
      this.items = await this.api.listHandovers(id, this.filterStatus);
    } catch {
      this.loadError = true;
    }
  }

  async claim(item: HandoverQueueItem): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    this.busy[item.id] = true;
    try {
      const updated = await this.api.claimHandover(id, item.id);
      const idx = this.items.findIndex((i) => i.id === item.id);
      if (idx >= 0) this.items[idx] = { ...this.items[idx], ...updated };
      if (this.filterStatus === "pending") this.items = this.items.filter((i) => i.id !== item.id);
    } catch {
      // 409: someone else changed it first; show the current queue.
      await this.load();
    } finally {
      this.busy[item.id] = false;
    }
  }

  async resolve(item: HandoverQueueItem): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    this.busy[item.id] = true;
    try {
      const updated = await this.api.resolveHandover(id, item.id);
      const idx = this.items.findIndex((i) => i.id === item.id);
      if (idx >= 0) this.items[idx] = { ...this.items[idx], ...updated };
      if (this.filterStatus === "assigned") this.items = this.items.filter((i) => i.id !== item.id);
    } catch {
      // 409: someone else changed it first; show the current queue.
      await this.load();
    } finally {
      this.busy[item.id] = false;
    }
  }

  statusBadge(status: string): string {
    switch (status) {
      case "pending": return "ck-badge ck-badge--warning";
      case "assigned": return "ck-badge ck-badge--info";
      case "closed": return "ck-badge ck-badge--success";
      default: return "ck-badge ck-badge--default";
    }
  }

  fmtDate(iso: string): string {
    return iso.slice(0, 16).replace("T", " ");
  }
}
