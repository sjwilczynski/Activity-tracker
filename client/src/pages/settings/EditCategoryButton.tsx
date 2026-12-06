import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { Category } from "../../data";
import { useEditCategory } from "../../data/mutations";
import { useFeedbackToast } from "../../hooks/useFeedbackToast";

function EditCategoryDialogBody({
  category,
  onPendingChange,
}: {
  category: Category;
  onPendingChange: (pending: boolean) => void;
}) {
  const [name, setName] = useState(category.name);
  const [active, setActive] = useState<"active" | "inactive">(
    category.active ? "active" : "inactive"
  );
  const mutation = useEditCategory();
  const { isPending: isSubmitting } = mutation;
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    onPendingChange(isSubmitting);
    return () => onPendingChange(false);
  }, [isSubmitting, onPendingChange]);

  useFeedbackToast(mutation, {
    successMessage: "Category updated successfully!",
    errorMessage: "Failed to update category",
    onSuccess: () => closeRef.current?.click(),
  });

  const handleSubmit = () => {
    if (!name.trim() || isSubmitting) return;
    mutation.mutate({
      id: category.id,
      category: {
        name: name.trim(),
        active: active === "active",
        description: category.description,
        activityNames: category.activityNames ?? [],
      },
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit Category</DialogTitle>
        <DialogDescription>Update category details</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor={`edit-cat-name-${category.id}`}>Category Name</Label>
          <Input
            id={`edit-cat-name-${category.id}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`edit-cat-type-${category.id}`}>Type</Label>
          <Select
            value={active}
            onValueChange={(v: "active" | "inactive") => setActive(v)}
          >
            <SelectTrigger id={`edit-cat-type-${category.id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={isSubmitting} ref={closeRef}>
            Cancel
          </Button>
        </DialogClose>
        <Button onClick={handleSubmit} disabled={isSubmitting || !name.trim()}>
          {isSubmitting ? "Saving..." : "Save Changes"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function EditCategoryButton({ category }: { category: Category }) {
  const [isPending, setIsPending] = useState(false);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={isPending}
          className="hover:bg-primary/10! hover:text-primary! hover:scale-110 active:scale-95 transition-all duration-150"
        >
          <Pencil className="size-4" />
          <span className="sr-only">Edit</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={!isPending}
        onEscapeKeyDown={(e) => {
          if (isPending) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (isPending) e.preventDefault();
        }}
      >
        <EditCategoryDialogBody
          category={category}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
