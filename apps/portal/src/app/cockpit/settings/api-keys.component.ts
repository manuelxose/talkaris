import { SlicePipe } from "@angular/common";
import { Component, OnInit, effect } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { ApiKey } from "../../core/models";

@Component({
  selector: "app-api-keys",
  standalone: true,
  imports: [CkLoadErrorComponent, RouterModule, FormsModule, SlicePipe],
  template: `
    <div class="ck-topbar">
      <div class="ck-topbar__breadcrumb">
        <span>Settings</span>
        <span>›</span>
        <strong>API Keys</strong>
      </div>
    </div>

    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">API Keys</h1>
          <p class="ck-page-header__sub">Authenticate programmatic access to the Talkaris API. Workspace ID: <code class="ck-auto-171">{{ store.activeTenantId() }}</code></p>
        </div>
        <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="createOpen = !createOpen">+ New Key</button>
      </div>

      @if (newKey) {
        <div class="ck-card ck-auto-175">
          <p class="ck-card__title ck-auto-176">Key created — copy it now, it won't be shown again</p>
          <div class="ck-auto-177">
            <code class="ck-auto-178">{{ newKey }}</code>
            <button class="ck-btn ck-btn--secondary ck-btn--sm" (click)="copyKey()">{{ copied ? 'Copied' : 'Copy' }}</button>
          </div>
          @if (exampleCall) {
            <p class="ck-auto-166">Try it:</p>
            <code class="ck-auto-178">{{ exampleCall }}</code>
          }
        </div>
      }

      @if (createOpen) {
        <div class="ck-card ck-auto-019">
          <p class="ck-card__title ck-auto-033">New API Key</p>
          <div class="ck-auto-165">
            <input class="ck-input" placeholder="Key name" [(ngModel)]="form.name" aria-label="Key name" />
            <div>
              <p class="ck-auto-166">Scopes</p>
              @for (scope of availableScopes; track scope) {
                <label class="ck-auto-168">
                  <input type="checkbox" [checked]="form.scopes.includes(scope)" (change)="toggleScope(scope)" />
                  {{ scope }}
                </label>
              }
            </div>
            @if (createError) { <div class="ck-alert ck-alert--danger" role="alert">{{ createError }}</div> }
            <div class="ck-auto-169">
              <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="create()" [disabled]="creating || !form.name.trim() || !form.scopes.length">
                {{ creating ? 'Creating…' : 'Create Key' }}
              </button>
              <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="createOpen = false">Cancel</button>
            </div>
          </div>
        </div>
      }

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      }
      <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
        <table class="ck-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Prefix</th>
              <th>Scopes</th>
              <th>Last Used</th>
              <th>Expires</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (k of keys; track k.id) {
              <tr>
                <td class="ck-auto-170">{{ k.name }}</td>
                <td><code class="ck-auto-171">{{ k.prefix }}…</code></td>
                <td>
                  @for (s of k.scopes; track s) {
                    <span class="ck-badge ck-badge--default ck-auto-179">{{ s }}</span>
                  }
                  @if (!k.scopes.length) { <span class="ck-auto-038">none</span> }
                </td>
                <td class="ck-auto-171">{{ k.lastUsedAt ? (k.lastUsedAt | slice:0:10) : '—' }}</td>
                <td class="ck-auto-171">{{ k.expiresAt ? (k.expiresAt | slice:0:10) : 'Never' }}</td>
                <td class="ck-auto-171">{{ k.createdAt | slice:0:10 }}</td>
                <td>
                  <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-106" (click)="revoke(k)">Revoke</button>
                </td>
              </tr>
            } @empty { @if (!loadError) {
              <tr><td colspan="7" class="ck-auto-137">No API keys yet</td></tr> }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class ApiKeysComponent implements OnInit {
  loadError = false;
  keys: ApiKey[] = [];
  createOpen = false;
  creating = false;
  newKey: string | null = null;
  exampleCall = "";
  copied = false;
  form = { name: "", scopes: [] as string[] };
  // M5.4: the scopes the API accepts (docs/talkaris-api-spec.md); a key needs at least one.
  readonly availableScopes = ["conversations:read", "leads:read", "analytics:read"];
  createError = "";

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
      this.keys = await this.api.listApiKeys(tenantId);
    } catch {
      this.loadError = true;
    }
  }

  toggleScope(scope: string): void {
    const idx = this.form.scopes.indexOf(scope);
    if (idx >= 0) this.form.scopes.splice(idx, 1);
    else this.form.scopes.push(scope);
  }

  async create(): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !this.form.name) return;
    this.creating = true;
    this.createError = "";
    try {
      const created = await this.api.createApiKey(id, { name: this.form.name, scopes: this.form.scopes });
      this.newKey = created.key;
      this.exampleCall = this.example(id, created.key, created.scopes);
      this.keys.unshift(created);
      this.createOpen = false;
      this.form = { name: "", scopes: [] };
    } catch {
      this.createError = "Could not create the key. Check the name and pick at least one scope.";
    } finally {
      this.creating = false;
    }
  }

  async revoke(k: ApiKey): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !confirm(`Revoke "${k.name}"?`)) return;
    await this.api.deleteApiKey(id, k.id);
    this.keys = this.keys.filter((x) => x.id !== k.id);
  }

  // M5.6: one ready-to-run call for the new key (more in docs/talkaris-api-examples.md).
  private example(tenantId: string, key: string, scopes: string[]): string {
    const path = scopes.includes("conversations:read") ? "conversations?limit=5" : scopes.includes("leads:read") ? "leads?limit=5" : "analytics/trends?period=7d";
    return `curl -s -H "Authorization: Bearer ${key}" "${location.origin}/api/v1/portal/tenants/${tenantId}/${path}"`;
  }

  copyKey(): void {
    if (!this.newKey) return;
    navigator.clipboard.writeText(this.newKey);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}
