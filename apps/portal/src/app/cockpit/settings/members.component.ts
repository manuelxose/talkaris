import { SlicePipe } from "@angular/common";
import { Component, OnInit, effect } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { WorkspaceMember } from "../../core/models";
import { CkIconComponent } from "../shell/ck-icon.component";

@Component({
  selector: "app-members",
  standalone: true,
  imports: [CkLoadErrorComponent, CkIconComponent, RouterModule, FormsModule, SlicePipe],
  template: `
    <div class="ck-topbar">
      <div class="ck-topbar__breadcrumb">
        <span>Settings</span>
        <span>›</span>
        <strong>Members</strong>
      </div>
    </div>

    <div class="ck-content">
      <div class="ck-page-header">
        <div>
          <h1 class="ck-page-header__title">Members</h1>
          <p class="ck-page-header__sub">Manage workspace access and roles</p>
        </div>
        <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="inviteOpen = true">+ Invite</button>
      </div>

      @if (inviteOpen) {
        <div class="ck-card ck-auto-175">
          <div class="ck-card__header">
            <p class="ck-card__title">Invite Member</p>
            <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="inviteOpen = false" aria-label="Close"><ck-icon name="close" /></button>
          </div>
          <div class="ck-auto-180">
            <input class="ck-input" type="email" placeholder="email@example.com" [(ngModel)]="inviteEmail" aria-label="Invite email" />
            <select class="ck-select" aria-label="Role" [(ngModel)]="inviteRole">
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
            </select>
            <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="sendInvite()" [disabled]="sending">
              {{ sending ? 'Sending…' : 'Send Invite' }}
            </button>
          </div>
          @if (inviteMsg) {
            <p class="ck-auto-181">{{ inviteMsg }}</p>
          }
        </div>
      }

      @if (loadError) {
        <ck-load-error (retry)="retry()" />
      }
      <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
        <table class="ck-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (m of members; track m.userId) {
              <tr>
                <td>
                  <div class="ck-auto-182">
                    <span class="ck-auto-183">{{ m.displayName ?? m.email }}</span>
                    @if (m.displayName) {
                      <span class="ck-auto-077">{{ m.email }}</span>
                    }
                  </div>
                </td>
                <td>
                  <select class="ck-select ck-auto-184" [attr.aria-label]="'Role for ' + m.email" [(ngModel)]="m.role" (ngModelChange)="updateRole(m)">
                    <option value="admin">admin</option>
                    <option value="editor">editor</option>
                    <option value="viewer">viewer</option>
                  </select>
                </td>
                <td><span class="ck-badge" [class]="statusBadge(m.status)">{{ m.status }}</span></td>
                <td class="ck-auto-171">{{ m.joinedAt | slice:0:10 }}</td>
                <td>
                  <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-106" (click)="remove(m)">Remove</button>
                </td>
              </tr>
            } @empty { @if (!loadError) {
              <tr><td colspan="5" class="ck-auto-137">No members yet</td></tr> }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class MembersComponent implements OnInit {
  loadError = false;
  members: WorkspaceMember[] = [];
  inviteOpen = false;
  inviteEmail = "";
  inviteRole: "admin" | "editor" | "viewer" = "editor";
  inviteMsg = "";
  sending = false;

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
      this.members = await this.api.tenantMembers(tenantId);
    } catch {
      this.loadError = true;
    }
  }

  async updateRole(m: WorkspaceMember): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    await this.api.updateMemberRole(id, m.userId, m.role);
  }

  async remove(m: WorkspaceMember): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !confirm(`Remove ${m.email}?`)) return;
    await this.api.removeMember(id, m.userId);
    this.members = this.members.filter((x) => x.userId !== m.userId);
  }

  async sendInvite(): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !this.inviteEmail) return;
    this.sending = true;
    try {
      await this.api.inviteMember(id, { email: this.inviteEmail, role: this.inviteRole });
      this.inviteMsg = `Invitation sent to ${this.inviteEmail}`;
      this.inviteEmail = "";
    } finally {
      this.sending = false;
    }
  }

  statusBadge(s: string): string {
    return s === "active" ? "ck-badge--success" : s === "disabled" ? "ck-badge--error" : "ck-badge--default";
  }
}
