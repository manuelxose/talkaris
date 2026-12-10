import { Component, OnInit, effect } from "@angular/core";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { ConversationItem } from "../../core/models";
import { DatePipe } from "@angular/common";
import { CkIconComponent } from "../shell/ck-icon.component";

@Component({
  selector: "app-conversations",
  standalone: true,
  imports: [CkLoadErrorComponent, CkIconComponent, DatePipe, RouterModule, FormsModule],
  template: `
    <div class="ck-topbar">
      <div class="ck-topbar__breadcrumb">
        <span>Conversations</span>
        <span>›</span>
        <strong>History</strong>
      </div>
    </div>

    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Conversations</h1>
          <p class="ck-page-header__sub">Full conversation history across all bots</p>
        </div>
        <div class="ck-page-header__actions">
          <div class="ck-tabs">
            <a class="ck-tab is-active" routerLink="/app/conversations" aria-current="page">History</a>
            <a class="ck-tab" routerLink="/app/conversations/live">Contact requests</a>
          </div>
        </div>
      </div>

      <div class="ck-toolbar">
        <div class="ck-search-wrap">
          <span class="ck-search-icon">⌕</span>
          <input class="ck-input ck-search" type="text" placeholder="Filter by bot, contact or excerpt..." [(ngModel)]="searchQuery" aria-label="Search conversations" />
        </div>
        <select class="ck-select ck-auto-132" [(ngModel)]="filterProject" aria-label="Filter by bot">
          <option value="">All bots</option>
          @for (key of projectKeys; track key) {
            <option [value]="key">{{ key }}</option>
          }
        </select>
      </div>

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      } @else if (loading) {
        <div class="ck-card">
          @for (i of [1,2,3,4,5]; track i) {
            <div class="ck-skeleton ck-auto-031"></div>
          }
        </div>
      } @else if (filtered.length > 0) {
        <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
          <table class="ck-table">
            <thead>
              <tr>
                <th>Conversation ID</th>
                <th>Bot</th>
                <th>Channel</th>
                <th>Messages</th>
                <th>Preview</th>
                <th>Started</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (conv of filtered; track conv.id) {
                <tr class="ck-auto-133" (click)="open(conv)">
                  <td class="ck-table__cell--mono">{{ conv.id.slice(0, 8) }}…</td>
                  <td>
                    <div class="ck-stack-xs">
                      <span class="ck-badge ck-badge--accent">{{ conv.projectKey }}</span>
                      @if (conv.contactLabel) {
                        <span class="ck-text-xs ck-text-muted">{{ conv.contactLabel }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <span class="ck-badge" [class]="channelBadge(conv.channelKind)">
                      {{ conv.channelKind || "widget" }}
                    </span>
                    @if (conv.isTest) {
                      <span class="ck-badge ck-badge--default" title="Opened from the Playground; not counted in analytics">Test</span>
                    }
                  </td>
                  <td>{{ conv.messageCount }}</td>
                  <td class="ck-table__cell--wrap">
                    <div class="ck-stack-xs">
                      <span>{{ conv.lastMessagePreview || "No excerpt available yet." }}</span>
                      @if (conv.lastMessageAt) {
                        <span class="ck-text-xs ck-text-muted">{{ conv.lastMessageAt | date: 'MMM d, HH:mm' }}</span>
                      }
                    </div>
                  </td>
                  <td class="ck-auto-038">
                    {{ conv.createdAt | date: 'MMM d, HH:mm' }}
                  </td>
                  <td>
                    <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="open(conv); $event.stopPropagation()">
                      Inspect
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (conversations.length < total) {
          <div class="ck-auto-160">
            <span>Showing {{ conversations.length }} of {{ total }} conversations</span>
            <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="loadMore()" [disabled]="loadingMore">{{ loadingMore ? 'Loading…' : 'Load more' }}</button>
          </div>
        }
      } @else {
        <div class="ck-card">
          <div class="ck-empty">
            <ck-icon class="ck-empty__icon" name="conversations" />
            <p class="ck-empty__title">{{ searchQuery ? 'No conversations found' : 'No conversations yet' }}</p>
            <p class="ck-empty__sub">
              Conversations will appear here once users interact with your bots.
            </p>
          </div>
        </div>
      }
    </div>
  `,
})
export class ConversationsComponent implements OnInit {
  loadError = false;
  conversations: ConversationItem[] = [];
  total = 0;
  loadingMore = false;
  readonly pageSize = 100;
  loading = true;
  searchQuery = "";
  filterProject = "";

  get projectKeys(): string[] {
    return [...new Set(this.conversations.map((c) => c.projectKey))];
  }

  get filtered(): ConversationItem[] {
    return this.conversations.filter((c) => {
      const q = this.searchQuery.toLowerCase();
      const matchSearch = !q
        || c.projectKey.toLowerCase().includes(q)
        || (c.contactLabel ?? "").toLowerCase().includes(q)
        || (c.lastMessagePreview ?? "").toLowerCase().includes(q);
      const matchProject = !this.filterProject || c.projectKey === this.filterProject;
      return matchSearch && matchProject;
    });
  }

  constructor(
    private readonly store: CockpitStore,
    private readonly api: PortalApiService,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) {
    this.filterProject = this.route.snapshot.queryParamMap.get("projectKey") ?? "";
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
      const page = await this.api.tenantPage<ConversationItem>(tenantId, "conversations", { limit: this.pageSize });
      this.conversations = page.items;
      this.total = page.total;
    } catch {
      this.loadError = true;
    } finally {
      this.loading = false;
    }
  }

  // M3.5: rows past the first page stay reachable; the server reports the real total.
  async loadMore(): Promise<void> {
    const tenantId = this.store.activeTenantId();
    if (!tenantId || this.loadingMore) return;
    this.loadingMore = true;
    try {
      const page = await this.api.tenantPage<ConversationItem>(tenantId, "conversations", { limit: this.pageSize, offset: this.conversations.length });
      this.conversations = [...this.conversations, ...page.items];
      this.total = page.total;
    } catch {
      this.loadError = true;
    } finally {
      this.loadingMore = false;
    }
  }

  open(conv: ConversationItem): void {
    this.router.navigate(["/app/conversations", conv.id]);
  }

  channelBadge(channel?: string | null): string {
    switch (channel) {
      case "telegram":
        return "ck-badge ck-badge--info";
      case "whatsapp":
        return "ck-badge ck-badge--success";
      case "other":
        return "ck-badge ck-badge--warning";
      default:
        return "ck-badge ck-badge--default";
    }
  }
}
