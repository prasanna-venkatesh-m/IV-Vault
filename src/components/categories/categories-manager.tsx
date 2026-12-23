"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Edit3Icon,
  FolderPlusIcon,
  FolderTreeIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import {
  createCategoryAction,
  createSubcategoryAction,
  deleteCategoryAction,
  deleteSubcategoryAction,
  updateCategoryAction,
  updateSubcategoryAction,
} from "@/lib/actions/categories";
import type {
  CategoryWithSubcategories,
  SubcategoryItem,
} from "@/lib/services/categories";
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

type CategoriesManagerProps = {
  categories: CategoryWithSubcategories[];
};

type CategoryDialogState =
  | { open: false }
  | { open: true; mode: "create" }
  | { open: true; mode: "edit"; category: CategoryWithSubcategories };

type SubcategoryDialogState =
  | { open: false }
  | { open: true; mode: "create"; categoryId: string; categoryName: string }
  | { open: true; mode: "edit"; subcategory: SubcategoryItem; categoryName: string };

type DeleteTarget =
  | { type: "category"; item: CategoryWithSubcategories }
  | { type: "subcategory"; item: SubcategoryItem }
  | null;

export function CategoriesManager({ categories }: CategoriesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");

  const [catDialog, setCatDialog] = useState<CategoryDialogState>({ open: false });
  const [subDialog, setSubDialog] = useState<SubcategoryDialogState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [formError, setFormError] = useState<string | null>(null);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        cat.subcategories.some((s) => s.name.toLowerCase().includes(q)),
    );
  }, [categories, search]);

  function openCreateCategory() {
    setFormError(null);
    setName("");
    setDescription("");
    setSortOrder(String(categories.length + 1));
    setCatDialog({ open: true, mode: "create" });
  }

  function openEditCategory(cat: CategoryWithSubcategories) {
    setFormError(null);
    setName(cat.name);
    setDescription(cat.description);
    setSortOrder(String(cat.sort_order));
    setCatDialog({ open: true, mode: "edit", category: cat });
  }

  function openCreateSubcategory(cat: CategoryWithSubcategories) {
    setFormError(null);
    setName("");
    setDescription("");
    setSortOrder(String(cat.subcategories.length + 1));
    setSubDialog({
      open: true,
      mode: "create",
      categoryId: cat.id,
      categoryName: cat.name,
    });
  }

  function openEditSubcategory(
    sub: SubcategoryItem,
    categoryName: string,
  ) {
    setFormError(null);
    setName(sub.name);
    setDescription(sub.description);
    setSortOrder(String(sub.sort_order));
    setSubDialog({
      open: true,
      mode: "edit",
      subcategory: sub,
      categoryName,
    });
  }

  function handleCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!catDialog.open) return;
    setFormError(null);

    const payload = {
      name,
      description,
      sortOrder: Number.parseInt(sortOrder, 10) || 0,
    };

    startTransition(async () => {
      const res =
        catDialog.mode === "create"
          ? await createCategoryAction(payload)
          : await updateCategoryAction(catDialog.category.id, payload);

      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }

      toast.success(
        catDialog.mode === "create" ? "Category created" : "Category updated",
      );
      setCatDialog({ open: false });
      router.refresh();
    });
  }

  function handleSubcategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subDialog.open) return;
    setFormError(null);

    const categoryId =
      subDialog.mode === "create"
        ? subDialog.categoryId
        : subDialog.subcategory.category_id;

    const payload = {
      categoryId,
      name,
      description,
      sortOrder: Number.parseInt(sortOrder, 10) || 0,
    };

    startTransition(async () => {
      const res =
        subDialog.mode === "create"
          ? await createSubcategoryAction(payload)
          : await updateSubcategoryAction(subDialog.subcategory.id, payload);

      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }

      toast.success(
        subDialog.mode === "create"
          ? "Subcategory created"
          : "Subcategory updated",
      );
      setSubDialog({ open: false });
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    startTransition(async () => {
      const res =
        target.type === "category"
          ? await deleteCategoryAction(target.item.id)
          : await deleteSubcategoryAction(target.item.id);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      setDeleteTarget(null);
      toast.success(
        target.type === "category"
          ? "Category deleted"
          : "Subcategory deleted",
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter categories or subcategories..."
            className="pl-9"
          />
        </div>

        <Button onClick={openCreateCategory}>
          <FolderPlusIcon className="size-4" />
          New Category
        </Button>
      </div>

      {/* Category Cards */}
      {filteredCategories.length === 0 ? (
        <EmptyState
          icon={FolderTreeIcon}
          title={
            categories.length === 0
              ? "No categories yet"
              : "No matching categories"
          }
          description={
            categories.length === 0
              ? "Create your first technical domain category to organize interview questions."
              : "Try a different search term or create a new category."
          }
          action={
            <Button onClick={openCreateCategory}>
              <FolderPlusIcon className="size-4" />
              New Category
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredCategories.map((cat) => (
            <Card key={cat.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{cat.name}</CardTitle>
                      <Badge variant="secondary" className="text-[11px]">
                        <Link
                          href={`/questions?category=${cat.id}`}
                          className="hover:underline"
                        >
                          {cat.question_count}{" "}
                          {cat.question_count === 1 ? "question" : "questions"}
                        </Link>
                      </Badge>
                    </div>
                    {cat.description ? (
                      <CardDescription>{cat.description}</CardDescription>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit category ${cat.name}`}
                    >
                      <Edit3Icon className="size-4 text-muted-foreground" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setDeleteTarget({ type: "category", item: cat })
                      }
                      aria-label={`Delete category ${cat.name}`}
                    >
                      <Trash2Icon className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-0">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      Subcategories ({cat.subcategories.length})
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => openCreateSubcategory(cat)}
                    >
                      <PlusIcon className="size-3.5" />
                      Add Subcategory
                    </Button>
                  </div>

                  {cat.subcategories.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                      No subcategories yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/60 rounded-lg border border-border">
                      {cat.subcategories.map((sub) => (
                        <li
                          key={sub.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/questions?category=${cat.id}&subcategory=${sub.id}`}
                                className="truncate font-medium text-foreground hover:underline"
                              >
                                {sub.name}
                              </Link>
                              <Badge variant="outline" className="text-[10px]">
                                {sub.question_count}
                              </Badge>
                            </div>
                            {sub.description ? (
                              <p className="truncate text-xs text-muted-foreground">
                                {sub.description}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              onClick={() => openEditSubcategory(sub, cat.name)}
                              aria-label={`Edit subcategory ${sub.name}`}
                            >
                              <Edit3Icon className="size-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              onClick={() =>
                                setDeleteTarget({ type: "subcategory", item: sub })
                              }
                              aria-label={`Delete subcategory ${sub.name}`}
                            >
                              <Trash2Icon className="size-3.5 text-destructive" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Category Dialog */}
      <Dialog
        open={catDialog.open}
        onOpenChange={(open) => {
          if (!open && !isPending) setCatDialog({ open: false });
        }}
      >
        <DialogContent showCloseButton={!isPending}>
          <form onSubmit={handleCategorySubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {catDialog.open && catDialog.mode === "edit"
                  ? "Edit Category"
                  : "Create Category"}
              </DialogTitle>
              <DialogDescription>
                Organize your interview questions by technical domain.
              </DialogDescription>
            </DialogHeader>

            {formError ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">Name *</Label>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., System Design"
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Description</Label>
                <Input
                  id="cat-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional short description"
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cat-order">Sort Order</Label>
                <Input
                  id="cat-order"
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
                onClick={() => setCatDialog({ open: false })}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : catDialog.open && catDialog.mode === "edit" ? (
                  "Save Changes"
                ) : (
                  "Create Category"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Subcategory Dialog */}
      <Dialog
        open={subDialog.open}
        onOpenChange={(open) => {
          if (!open && !isPending) setSubDialog({ open: false });
        }}
      >
        <DialogContent showCloseButton={!isPending}>
          <form onSubmit={handleSubcategorySubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {subDialog.open && subDialog.mode === "edit"
                  ? "Edit Subcategory"
                  : "Create Subcategory"}
              </DialogTitle>
              <DialogDescription>
                {subDialog.open
                  ? `Parent category: ${subDialog.categoryName}`
                  : ""}
              </DialogDescription>
            </DialogHeader>

            {formError ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="sub-name">Name *</Label>
                <Input
                  id="sub-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Caching & Load Balancing"
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-desc">Description</Label>
                <Input
                  id="sub-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional short description"
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sub-order">Sort Order</Label>
                <Input
                  id="sub-order"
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
                onClick={() => setSubDialog({ open: false })}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : subDialog.open && subDialog.mode === "edit" ? (
                  "Save Changes"
                ) : (
                  "Create Subcategory"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={
          deleteTarget?.type === "category"
            ? `Delete category "${deleteTarget.item.name}"?`
            : deleteTarget?.type === "subcategory"
              ? `Delete subcategory "${deleteTarget.item.name}"?`
              : "Confirm delete"
        }
        description={
          deleteTarget?.type === "category"
            ? "All subcategories under this category will also be deleted. Linked questions will remain in your vault as uncategorized."
            : "Linked questions will remain in your vault with their subcategory cleared."
        }
        confirmLabel="Delete"
        variant="destructive"
        pending={isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
