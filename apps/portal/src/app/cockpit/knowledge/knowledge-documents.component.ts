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
          <span class="ck-badge ck-badge--default">{{ documents.length }} indexed</span>
        </div>
      </div>

      <div class="ck-toolbar">
        <div class="ck-search-wrap">
          <span class="ck-search-icon">⌕</span>
          <input class="ck-input ck-search" type="text" placeholder="Search documents..." [(ngModel)]="searchQuery" aria-label="Search documents" />
        </div>
        <select class="ck-select ck-auto-157" [(ngModel)]="filterBot" aria-label="Filter by bot">
          <option value="">All bots</option>
          @for (key of botKeys; track key) {
            <option [value]="key">{{ key }}</option>
          }
        </select>
        <select class="ck-select ck-auto-035" [(ngModel)]="filterType" aria-label="Filter by type">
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
      } @else if (filtered.length > 0) {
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
              @for (doc of filtered; track doc.id) {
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
        <p class="ck-auto-160">
          Showing {{ filtered.length }} of {{ documents.length }} documents
        </p>
      } @else {
        <div class="ck-card">
          <div class="ck-empty">
            <ck-icon class="ck-empty__icon" name="documents" />
            <p class="ck-empty__title">{{ searchQuery ? 'No documents found' : 'No documents indexed' }}</p>
            <p class="ck-empty__sub">
              {{ searchQuery ? 'Try a different search term.' : 'Add a knowledge source and run an ingestion job to index documents.' }}
            </p>
            @if (!searchQuery) {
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
  loading = true;
  searchQuery = "";
  filterBot = "";
  filterType = "";

  get botKeys(): string[] {
    return [...new Set(this.documents.map((d) => d.projectKey))];
  }

  get filtered(): DocumentItem[] {
    return this.documents.filter((d) => {
      const q = this.searchQuery.toLowerCase();
      const matchSearch =
        !q || d.title.toLowerCase().includes(q) || d.canonicalUrl.toLowerCase().includes(q);
      const matchBot = !this.filterBot || d.projectKey === this.filterBot;
      const matchType = !this.filterType || d.docType === this.filterType;
      return matchSearch && matchBot && matchType;
    });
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
      this.documents = await this.api.tenantDocuments(tenantId);
    } catch {
      this.loadError = true;
    } finally {
      this.loading = false;
    }
  }
}
