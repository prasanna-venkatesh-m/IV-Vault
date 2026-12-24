"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BriefcaseIcon,
  Edit3Icon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import {
  createRoleAction,
  deleteRoleAction,
  updateRoleAction,
} from "@/lib/actions/roles";
import type { RoleWithCount } from "@/lib/services/roles";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RolesManagerProps = {
  roles: RoleWithCount[];
};

type RoleDialogState =
  | { open: false }
  | { open: true; mode: "create" }
  | { open: true; mode: "edit"; role: RoleWithCount };

export function RolesManager({ roles }: RolesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<RoleDialogState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<RoleWithCount | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [formError, setFormError] = useState<string | null>(null);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q),
    );
  }, [roles, search]);

  function openCreate() {
    setFormError(null);
    setName("");
    setDescription("");
    setSortOrder(String(roles.length + 1));
    setDialog({ open: true, mode: "create" });
  }

  function openEdit(role: RoleWithCount) {
    setFormError(null);
    setName(role.name);
    setDescription(role.description);
    setSortOrder(String(role.sort_order));
    setDialog({ open: true, mode: "edit", role });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dialog.open) return;
    setFormError(null);

    const payload = {
      name,
      description,
      sortOrder: Number.parseInt(sortOrder, 10) || 0,
    };

    startTransition(async () => {
      const res =
        dialog.mode === "create"
          ? await createRoleAction(payload)
          : await updateRoleAction(dialog.role.id, payload);

      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }

      toast.success(dialog.mode === "create" ? "Role created" : "Role updated");
      setDialog({ open: false });
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;

    startTransition(async () => {
      const res = await deleteRoleAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDeleteTarget(null);
      toast.success("Role deleted");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter roles..."
            className="pl-9"
          />
        </div>

        <Button onClick={openCreate}>
          <PlusIcon className="size-4" />
          New Role
        </Button>
      </div>

      {filteredRoles.length === 0 ? (
        <EmptyState
          icon={BriefcaseIcon}
          title={roles.length === 0 ? "No roles yet" : "No matching roles"}
          description={
            roles.length === 0
              ? "Add target engineering roles to map questions to specific interviews."
              : "Try a different search term or create a new role."
          }
          action={
            <Button onClick={openCreate}>
              <PlusIcon className="size-4" />
              New Role
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRoles.map((role) => (
            <Card key={role.id} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <CardTitle className="text-base">{role.name}</CardTitle>
                    {role.description ? (
                      <CardDescription>{role.description}</CardDescription>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(role)}
                      aria-label={`Edit role ${role.name}`}
                    >
                      <Edit3Icon className="size-4 text-muted-foreground" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(role)}
                      aria-label={`Delete role ${role.name}`}
                    >
                      <Trash2Icon className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-2">
                <Badge variant="secondary" className="text-xs">
                  <Link
                    href={`/questions?role=${role.id}`}
                    className="hover:underline"
                  >
                    {role.question_count}{" "}
                    {role.question_count === 1 ? "question" : "questions"}
                  </Link>
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={dialog.open}
        onOpenChange={(open) => {
          if (!open && !isPending) setDialog({ open: false });
        }}
      >
        <DialogContent showCloseButton={!isPending}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {dialog.open && dialog.mode === "edit"
                  ? "Edit Role"
                  : "Create Role"}
              </DialogTitle>
              <DialogDescription>
                Define target engineering roles for filtering and mapping
                interview questions.
              </DialogDescription>
            </DialogHeader>

            {formError ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="role-name">Role Name *</Label>
                <Input
                  id="role-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Senior Backend Engineer"
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role-desc">Description</Label>
                <Input
                  id="role-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional focus areas or expectations"
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="role-order">Sort Order</Label>
                <Input
                  id="role-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDialog({ open: false })}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : dialog.open && dialog.mode === "edit" ? (
                  "Save Changes"
                ) : (
                  "Create Role"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={
          deleteTarget ? `Delete role "${deleteTarget.name}"?` : "Delete role?"
        }
        description="Questions mapped to this role will remain in your vault, with only the role mapping removed."
        confirmLabel="Delete"
        variant="destructive"
        pending={isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
