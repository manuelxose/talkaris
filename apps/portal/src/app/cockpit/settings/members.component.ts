import { SlicePipe } from "@angular/common";
import { Component, OnInit, computed, effect } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { CockpitStore } from "../cockpit-store.service";
import { CkLoadErrorComponent } from "../shell/ck-load-error.component";
import { PortalApiService } from "../../core/portal-api.service";
import { SessionStore } from "../../core/session.store";
import { TenantRole, WorkspaceInvitation, WorkspaceMember } from "../../core/models";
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
        @if (canManage()) {
          <button class="ck-btn ck-btn--primary ck-btn--sm" (click)="inviteOpen = true">+ Invite</button>
        }
      </div>

      @if (memberError) {
        <div class="ck-alert ck-alert--danger ck-auto-175" role="alert">{{ memberError }}</div>
      }

      @if (inviteOpen && canManage()) {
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
      @if (invitations.length) {
        <div class="ck-auto-175">
          <h2 class="ck-section-title">Pending invitations</h2>
          <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Pending invitations">
            <table class="ck-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Expires</th>
                  @if (canManage()) { <th>Actions</th> }
                </tr>
              </thead>
              <tbody>
                @for (i of invitations; track i.id) {
                  <tr>
                    <td><span class="ck-auto-183">{{ i.email }}</span></td>
                    <td>{{ i.role }}</td>
                    <td>
                      <span class="ck-badge" [class]="isExpired(i) ? 'ck-badge--error' : 'ck-badge--default'">{{ isExpired(i) ? 'expired' : 'pending' }}</span>
                    </td>
                    <td class="ck-auto-171">{{ i.expiresAt | slice:0:10 }}</td>
                    @if (canManage()) {
                    <td>
                      <button class="ck-btn ck-btn--ghost ck-btn--sm" (click)="resend(i)" [attr.aria-label]="'Resend invitation to ' + i.email">Resend</button>
                      <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-106" (click)="revoke(i)" [attr.aria-label]="'Revoke invitation to ' + i.email">Revoke</button>
                    </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
      <div class="ck-table-wrap" tabindex="0" role="region" aria-label="Scrollable table">
        <table class="ck-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined</th>
              @if (canManage()) { <th>Actions</th> }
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
                  @if (canManage()) {
                    <select class="ck-select ck-auto-184" [attr.aria-label]="'Role for ' + m.email" [ngModel]="m.role" (ngModelChange)="updateRole(m, $event)">
                      <option value="admin">admin</option>
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                  } @else {
                    {{ m.role }}
                  }
                </td>
                <td><span class="ck-badge" [class]="statusBadge(m.status)">{{ m.status }}</span></td>
                <td class="ck-auto-171">{{ m.joinedAt | slice:0:10 }}</td>
                @if (canManage()) {
                  <td>
                    <button class="ck-btn ck-btn--ghost ck-btn--sm ck-auto-106" (click)="remove(m)" [attr.aria-label]="'Remove ' + m.email">Remove</button>
                  </td>
                }
              </tr>
            } @empty { @if (!loadError) {
              <tr><td [attr.colspan]="canManage() ? 5 : 4" class="ck-auto-137">No members yet</td></tr> }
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
  invitations: WorkspaceInvitation[] = [];
  inviteOpen = false;
  inviteEmail = "";
  inviteRole: "admin" | "editor" | "viewer" = "editor";
  inviteMsg = "";
  sending = false;
  memberError = "";
  // M5.3: only admins (and superadmins) see management actions; the server checks again.
  readonly canManage = computed(() => {
    const user = this.session.user();
    return user?.platformRole === "superadmin" ||
      user?.memberships.some((m) => m.tenantId === this.store.activeTenantId() && m.role === "admin") === true;
  });

  constructor(readonly store: CockpitStore, private readonly api: PortalApiService, private readonly session: SessionStore) {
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
      [this.members, this.invitations] = await Promise.all([this.api.tenantMembers(tenantId), this.api.tenantInvitations(tenantId)]);
    } catch {
      this.loadError = true;
    }
  }

  isExpired(i: WorkspaceInvitation): boolean {
    return new Date(i.expiresAt).getTime() <= Date.now();
  }

  private deliveryMessage(email: string, delivered: boolean): string {
    return delivered ? `Invitation sent to ${email}` : `Invitation saved for ${email}, but the email could not be sent. Use Resend to try again.`;
  }

  private upsertInvitation(invitation: WorkspaceInvitation): void {
    this.invitations = [invitation, ...this.invitations.filter((x) => x.id !== invitation.id)];
  }

  async resend(i: WorkspaceInvitation): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id) return;
    this.inviteOpen = true;
    try {
      const r = await this.api.resendInvitation(id, i.id);
      this.upsertInvitation(r.invitation);
      this.inviteMsg = this.deliveryMessage(i.email, r.delivered);
    } catch {
      this.inviteMsg = `Could not resend the invitation to ${i.email}.`;
    }
  }

  async revoke(i: WorkspaceInvitation): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !confirm(`Revoke the invitation to ${i.email}? The link will stop working.`)) return;
    try {
      await this.api.revokeInvitation(id, i.id);
      this.invitations = this.invitations.filter((x) => x.id !== i.id);
    } catch {
      this.inviteOpen = true;
      this.inviteMsg = `Could not revoke the invitation to ${i.email}.`;
    }
  }

  private failure(error: unknown, action: string): string {
    return (error as { error?: { code?: string } }).error?.code === "LAST_ADMIN"
      ? "The workspace needs at least one active admin. Make another member admin first."
      : `Could not ${action}. Try again.`;
  }

  private isSelf(m: WorkspaceMember): boolean {
    return m.userId === this.session.user()?.id;
  }

  async updateRole(m: WorkspaceMember, role: TenantRole): Promise<void> {
    const id = this.store.activeTenantId();
    const previous = m.role;
    this.memberError = "";
    if (!id || (this.isSelf(m) && role !== "admin" && !confirm("You will lose admin access to this workspace. Continue?"))) {
      // Let the select render the picked value first, so restoring the old one is seen as a change.
      m.role = role;
      setTimeout(() => (m.role = previous));
      return;
    }
    m.role = role;
    try {
      await this.api.updateMemberRole(id, m.userId, role);
    } catch (error) {
      m.role = previous;
      this.memberError = this.failure(error, `change the role of ${m.email}`);
    }
  }

  async remove(m: WorkspaceMember): Promise<void> {
    const id = this.store.activeTenantId();
    this.memberError = "";
    if (!id || !confirm(this.isSelf(m) ? "Remove yourself from this workspace? You will lose access." : `Remove ${m.email}?`)) return;
    try {
      await this.api.removeMember(id, m.userId);
      this.members = this.members.filter((x) => x.userId !== m.userId);
    } catch (error) {
      this.memberError = this.failure(error, `remove ${m.email}`);
    }
  }

  async sendInvite(): Promise<void> {
    const id = this.store.activeTenantId();
    if (!id || !this.inviteEmail) return;
    this.sending = true;
    try {
      const r = await this.api.inviteMember(id, { email: this.inviteEmail, role: this.inviteRole });
      this.upsertInvitation(r.invitation);
      this.inviteMsg = this.deliveryMessage(r.invitation.email, r.delivered);
      this.inviteEmail = "";
    } catch (error) {
      this.inviteMsg = (error as { error?: { code?: string } }).error?.code === "ALREADY_MEMBER"
        ? `${this.inviteEmail} is already a member of this workspace.`
        : "Could not create the invitation. Check the email and try again.";
    } finally {
      this.sending = false;
    }
  }

  statusBadge(s: string): string {
    return s === "active" ? "ck-badge--success" : s === "disabled" ? "ck-badge--error" : "ck-badge--default";
  }
}
