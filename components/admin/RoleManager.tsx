"use client";

import React, { useEffect, useState } from "react";
import type { User } from "../productData";
import {
  hasPerm,
  type CustomRole,
  type PermissionGroup,
  type RoleInvite,
} from "@/lib/permissions";
import {
  getPermissionCatalog,
  getCustomRoles,
  createCustomRole,
  updateCustomRole,
  deleteCustomRole,
  getRoleInvites,
  createRoleInvite,
  deleteRoleInvite,
  createUser,
} from "@/lib/api";
import PermissionMatrix from "./PermissionMatrix";
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconClose,
  IconShield,
  IconCheck,
  IconKey,
} from "../icons";

interface RoleManagerProps {
  currentUser: User;
}

export default function RoleManager({ currentUser }: RoleManagerProps) {
  const [catalog, setCatalog] = useState<PermissionGroup[]>([]);
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Role modal state
  const [roleModal, setRoleModal] = useState<{
    mode: "create" | "edit";
    role?: CustomRole;
  } | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [rolePerms, setRolePerms] = useState<string[]>([]);
  const [roleUserEmail, setRoleUserEmail] = useState("");
  const [roleUserPassword, setRoleUserPassword] = useState("");
  const [roleUserFirstName, setRoleUserFirstName] = useState("");
  const [roleUserLastName, setRoleUserLastName] = useState("");
  const [savingRole, setSavingRole] = useState(false);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState<string>("");
  const [invitePerms, setInvitePerms] = useState<string[]>([]);
  const [savingInvite, setSavingInvite] = useState(false);
  const [createdInviteUrl, setCreatedInviteUrl] = useState("");

  const canCreateRole = hasPerm(currentUser, "roles.create");
  const canEditRole = hasPerm(currentUser, "roles.edit");
  const canDeleteRole = hasPerm(currentUser, "roles.delete");
  const canInvite = hasPerm(currentUser, "roles.invite");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadAll = async () => {
    setLoading(true);
    const [catRes, rolesRes] = await Promise.all([
      getPermissionCatalog(),
      getCustomRoles(),
    ]);
    setCatalog(Array.isArray(catRes?.catalog) ? catRes.catalog : []);
    setRoles(rolesRes);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const openCreateRole = () => {
    setRoleName("");
    setRoleDesc("");
    setRolePerms([]);
    setRoleUserEmail("");
    setRoleUserPassword("");
    setRoleUserFirstName("");
    setRoleUserLastName("");
    setRoleModal({ mode: "create" });
  };

  const openEditRole = (role: CustomRole) => {
    setRoleName(role.name);
    setRoleDesc(role.description || "");
    setRolePerms(Array.isArray(role.permissions) ? role.permissions : []);
    setRoleModal({ mode: "edit", role });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) return;
    setSavingRole(true);

    const res =
      roleModal?.mode === "edit" && roleModal.role
        ? await updateCustomRole(roleModal.role.id, {
            name: roleName.trim(),
            description: roleDesc.trim(),
            permissions: rolePerms,
          })
        : await createCustomRole({
            name: roleName.trim(),
            description: roleDesc.trim(),
            permissions: rolePerms,
          });

    setSavingRole(false);
    if (res.success) {
      if (roleModal?.mode === "create" && roleUserEmail.trim()) {
        if (!roleUserPassword || roleUserPassword.length < 6) {
          showToast(`Role "${roleName}" created, but user password must be at least 6 characters.`);
          setSavingRole(false);
          setRoleModal(null);
          await loadAll();
          return;
        }
        const userRes = await createUser({
          email: roleUserEmail.trim(),
          password: roleUserPassword,
          first_name: roleUserFirstName.trim(),
          last_name: roleUserLastName.trim(),
          role: "staff",
          custom_role: res.data?.id,
        });
        if (userRes.success) {
          showToast(`Role "${roleName}" & user "${roleUserEmail.trim()}" created!`);
        } else {
          showToast(`Role "${roleName}" created, but failed to create user.`);
        }
      } else {
        showToast(
          roleModal?.mode === "edit"
            ? `Role "${roleName}" updated.`
            : `Role "${roleName}" created.`
        );
      }
      setRoleModal(null);
      await loadAll();
    } else {
      showToast(res.error || "Failed to save role.");
    }
  };

  const handleDeleteRole = async (role: CustomRole) => {
    if (!window.confirm(`Delete role "${role.name}"? Assigned users will lose these role permissions.`)) {
      return;
    }
    const res = await deleteCustomRole(role.id);
    if (res.success) {
      showToast(`Role "${role.name}" deleted.`);
      await loadAll();
    } else {
      showToast("Failed to delete role.");
    }
  };

  const openInviteModal = () => {
    setInviteEmail("");
    setInviteRoleId("");
    setInvitePerms([]);
    setCreatedInviteUrl("");
    setInviteModalOpen(true);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSavingInvite(true);

    const res = await createRoleInvite({
      email: inviteEmail.trim(),
      custom_role: inviteRoleId ? Number(inviteRoleId) : null,
      permissions: invitePerms,
    });

    setSavingInvite(false);
    if (res.success && res.data?.token) {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "https://kawaiisubete.com";
      setCreatedInviteUrl(`${origin}/invite?token=${res.data.token}`);
      showToast("Invite link created!");
      await loadAll();
    } else {
      showToast(res.error || "Failed to create invite link.");
    }
  };

  const handleCopyInvite = (token: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://kawaiisubete.com";
    navigator.clipboard.writeText(`${origin}/invite?token=${token}`);
    showToast("Invite link copied to clipboard!");
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#171136] text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2">
          <IconCheck className="w-4 h-4 text-[#2ECC8F]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
            Role Management
          </h1>
          <p className="text-xs sm:text-sm text-[#736E9B]">
            Create custom staff roles, assign granular CRUD permissions, and invite team members.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {canCreateRole && (
            <button
              type="button"
              onClick={openCreateRole}
              className="bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <IconPlus className="w-4 h-4" />
              <span>Create Role</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#EAE3F7] p-12 text-center text-xs text-[#736E9B]">
          Loading roles & permissions...
        </div>
      ) : roles.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-[#D9CEEE] p-12 text-center">
            <IconShield className="w-8 h-8 text-[#7B5CFF] mx-auto mb-2" />
            <p className="text-sm font-bold text-[#171136]">No custom roles yet</p>
            <p className="text-xs text-[#736E9B] mt-1">
              Create your first custom role to grant specific module permissions to team members.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {roles.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-3xl border border-[#EAE3F7] p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-base text-[#171136]">
                        {r.name}
                      </h3>
                      {r.description && (
                        <p className="text-xs text-[#736E9B] mt-0.5">
                          {r.description}
                        </p>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F6F1FF] text-[#7B5CFF]">
                      {r.permissions?.length || 0} perms
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#F0EBF8]">
                  <span className="text-xs font-semibold text-[#736E9B]">
                    {r.users_count} {r.users_count === 1 ? "member" : "members"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {canEditRole && (
                      <button
                        type="button"
                        onClick={() => openEditRole(r)}
                        className="p-2 rounded-xl bg-[#F8F6FD] hover:bg-[#EFE9FF] text-[#171136] cursor-pointer"
                        title="Edit Role"
                      >
                        <IconEdit className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDeleteRole && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(r)}
                        className="p-2 rounded-xl bg-[#FFF0F3] hover:bg-[#FFE0E6] text-[#FF4D6D] cursor-pointer"
                        title="Delete Role"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      {/* Create / Edit Role Modal */}
      {roleModal && (
        <div className="fixed inset-0 z-50 bg-[#171136]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#EAE3F7] shadow-2xl w-full max-w-3xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-[#FFF0F3] text-[#FF4D6D] flex items-center justify-center">
                  <IconShield className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="font-extrabold text-lg text-[#171136]">
                    {roleModal.mode === "edit" ? "Edit Custom Role" : "Create Custom Role"}
                  </h2>
                  <p className="text-xs text-[#736E9B]">
                    Select module-level CRUD permissions for this role.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoleModal(null)}
                className="w-8 h-8 rounded-full bg-[#F6F1FF] text-[#736E9B] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#171136] block mb-1">
                    Role Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="e.g. Order & Inventory Manager"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7] text-sm font-medium outline-none focus:border-[#FF4D6D]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#171136] block mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="Optional short description"
                    className="w-full h-11 px-3.5 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7] text-sm font-medium outline-none focus:border-[#FF4D6D]"
                  />
                </div>
              </div>

              {roleModal.mode === "create" && (
                <div className="rounded-2xl border border-[#EAE3F7] bg-[#FAF8FE]/70 p-3.5 space-y-2.5">
                  <p className="text-xs font-extrabold text-[#171136]">
                    Assign User Account (Optional — login with email &amp; password)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={roleUserFirstName}
                      onChange={(e) => setRoleUserFirstName(e.target.value)}
                      placeholder="First Name (optional)"
                      className="h-10 px-3 rounded-xl bg-white border border-[#EAE3F7] text-xs font-medium outline-none focus:border-[#FF4D6D]"
                    />
                    <input
                      type="text"
                      value={roleUserLastName}
                      onChange={(e) => setRoleUserLastName(e.target.value)}
                      placeholder="Last Name (optional)"
                      className="h-10 px-3 rounded-xl bg-white border border-[#EAE3F7] text-xs font-medium outline-none focus:border-[#FF4D6D]"
                    />
                    <input
                      type="email"
                      value={roleUserEmail}
                      onChange={(e) => setRoleUserEmail(e.target.value)}
                      placeholder="User Email (e.g. staff@kawaiisubete.com)"
                      className="h-10 px-3 rounded-xl bg-white border border-[#EAE3F7] text-xs font-medium outline-none focus:border-[#FF4D6D]"
                    />
                    <input
                      type="password"
                      value={roleUserPassword}
                      onChange={(e) => setRoleUserPassword(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      className="h-10 px-3 rounded-xl bg-white border border-[#EAE3F7] text-xs font-medium outline-none focus:border-[#FF4D6D]"
                    />
                  </div>
                </div>
              )}

              <PermissionMatrix
                catalog={catalog}
                selected={rolePerms}
                onChange={setRolePerms}
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleModal(null)}
                  className="px-4 py-2.5 rounded-2xl bg-gray-100 text-gray-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="px-5 py-2.5 rounded-2xl bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-60"
                >
                  {savingRole ? "Saving..." : roleModal.mode === "edit" ? "Save Changes" : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
