import { Component, OnInit, effect } from "@angular/core";
import { RouterModule } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { DocumentItem } from "../../core/models";
import { DatePipe } from "@angular/common";
import { CkIconComponent } from "../shell/ck-icon.component";

@Component({
  selector: "app-knowledge-documents",
  standalone: true,
  imports: [CkLoadErrorComponent, CkIconComponent, DatePipe, RouterModule, FormsModule],
  template: `
    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Documents</h1>
          <p class="ck-page-header__sub">Indexed knowledge chunks available to your bots</p>
        </div>
        <div class="ck-page-header__actions">
          <span class="ck-badge ck-badge--default">{{ total }} indexed</span>
        </div>
      </div>

      <div class="ck-toolbar">
        <div class="ck-search-wrap">
          <span class="ck-search-icon">⌕</span>
          <input class="ck-input ck-search" type="text" placeholder="Search documents..." [(ngModel)]="searchQuery" (ngModelChange)="searchChanged()" aria-label="Search documents" />
        </div>
        <select class="ck-select ck-auto-157" [(ngModel)]="filterBot" (ngModelChange)="filtersChanged()" aria-label="Filter by bot">
          <option value="">All bots</option>
          @for (key of botKeys; track key) {
            <option [value]="key">{{ key }}</option>
          }
        </select>
        <select class="ck-select ck-auto-035" [(ngModel)]="filterType" (ngModelChange)="filtersChanged()" aria-label="Filter by type">
          <option value="">All types</option>
          <option value="web">Web</option>
          <option value="pdf">PDF</option>
          <option value="markdown">Markdown</option>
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
      } @else if (documents.length > 0) {
        <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
          <table class="ck-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Bot</th>
                <th>Source</th>
                <th>Language</th>
                <th>Version</th>
                <th>Last ingested</th>
              </tr>
            </thead>
            <tbody>
              @for (doc of documents; track doc.id) {
                <tr>
                  <td>
                    <div class="ck-table__cell--strong ck-auto-158" [title]="doc.title">
                      {{ doc.title }}
                    </div>
                    <a
                      [href]="doc.canonicalUrl"
                      target="_blank"
                      rel="noopener"
                      class="ck-auto-159"
                    >
                      {{ doc.canonicalUrl }}
                    </a>
                  </td>
                  <td><span class="ck-badge ck-badge--accent">{{ doc.projectKey }}</span></td>
                  <td class="ck-table__cell--mono ck-auto-147">{{ doc.sourceKey }}</td>
                  <td class="ck-auto-073">{{ doc.language }}</td>
                  <td class="ck-auto-073">v{{ doc.currentVersion }}</td>
                  <td class="ck-auto-010">
                    {{ doc.lastIngestedAt ? (doc.lastIngestedAt | date: 'MMM d, HH:mm') : '—' }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="ck-auto-160">
          <span>Showing {{ offset + 1 }}–{{ offset + documents.length }} of {{ total }} documents</span>
          @if (total > pageSize) {
            <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="goTo(offset - pageSize)" [disabled]="offset === 0">Previous</button>
            <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="goTo(offset + pageSize)" [disabled]="offset + documents.length >= total">Next</button>
          }
        </div>
      } @else {
        <div class="ck-card">
          <div class="ck-empty">
            <ck-icon class="ck-empty__icon" name="documents" />
            <p class="ck-empty__title">{{ hasFilters ? 'No documents found' : 'No documents indexed' }}</p>
            <p class="ck-empty__sub">
              {{ hasFilters ? 'Try a different search or filter.' : 'Add a knowledge source and run an ingestion job to index documents.' }}
            </p>
            @if (!hasFilters) {
              <a class="ck-btn ck-btn--secondary" routerLink="/app/knowledge">Manage Sources</a>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class KnowledgeDocumentsComponent implements OnInit {
  loadError = false;
  documents: DocumentItem[] = [];
  botKeys: string[] = [];
  total = 0;
  offset = 0;
  readonly pageSize = 50;
  loading = true;
  searchQuery = "";
  filterBot = "";
  filterType = "";
  private searchTimer?: ReturnType<typeof setTimeout>;
  private requestSeq = 0;
  private botsTenantId = "";

  get hasFilters(): boolean {
    return Boolean(this.searchQuery.trim() || this.filterBot || this.filterType);
  }

  // M3.5: search and filters run on the server, so documents past the first page stay reachable.
  searchChanged(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.filtersChanged(), 300);
  }

  filtersChanged(): void {
    this.offset = 0;
    this.retry();
  }

  goTo(offset: number): void {
    this.offset = Math.max(0, offset);
    this.retry();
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
    const seq = ++this.requestSeq;
    try {
      const [page, projects] = await Promise.all([
        this.api.tenantPage<DocumentItem>(tenantId, "documents", {
          limit: this.pageSize,
          offset: this.offset,
          q: this.searchQuery.trim(),
          projectKey: this.filterBot,
          docType: this.filterType,
        }),
        this.botsTenantId === tenantId ? Promise.resolve(null) : this.api.tenantProjects(tenantId),
      ]);
      if (seq !== this.requestSeq) return;
      this.documents = page.items;
      this.total = page.total;
      if (projects) {
        this.botKeys = projects.map((p) => p.projectKey);
        this.botsTenantId = tenantId;
      }
    } catch {
      if (seq === this.requestSeq) this.loadError = true;
    } finally {
      if (seq === this.requestSeq) this.loading = false;
    }
  }
}
