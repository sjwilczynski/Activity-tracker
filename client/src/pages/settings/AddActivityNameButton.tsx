import { Plus } from "lucide-react";
import { useRef, useState } from "react";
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
  NativeSelect,
  NativeSelectOption,
} from "../../components/ui/native-select";
import type { Category } from "../../data";
import { useAddActivityName } from "../../data/mutations";
import { useFeedbackToast } from "../../hooks/useFeedbackToast";

export function AddActivityNameButton({
  categories,
}: {
  categories: Category[];
}) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const mutation = useAddActivityName();
  const { isPending } = mutation;
  const closeRef = useRef<HTMLButtonElement>(null);

  const isValid = name.trim().length > 0 && categoryId.length > 0;

  useFeedbackToast(mutation, {
    successMessage: "Activity name added successfully!",
    errorMessage: "Failed to add activity name",
    onSuccess: () => closeRef.current?.click(),
  });

  const handleSubmit = () => {
    if (!isValid || isPending) return;
    mutation.mutate({ activityName: name.trim(), categoryId });
  };

  return (
    <Dialog
      onOpenChange={(isOpen) => {
        if (isOpen && !isPending) {
          mutation.reset();
          setName("");
          setCategoryId(categories[0]?.id ?? "");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="w-full sm:w-auto" disabled={isPending}>
          <Plus className="size-4 mr-2" />
          Add Activity Name
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Activity Name</DialogTitle>
          <DialogDescription>
            Add a new activity name and assign it to a category
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="new-activity-name">Activity Name</Label>
            <Input
              id="new-activity-name"
              placeholder="e.g., Running, Swimming"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isPending && isValid) handleSubmit();
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-activity-category">Category</Label>
            <NativeSelect
              id="new-activity-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              wrapperClassName="w-full"
            >
              <NativeSelectOption value="" disabled>
                Select category
              </NativeSelectOption>
              {categories.map((cat) => (
                <NativeSelectOption key={cat.id} value={cat.id}>
                  {cat.name} ({cat.active ? "active" : "inactive"})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" ref={closeRef}>
              Cancel
            </Button>
          </DialogClose>
          <Button onClick={handleSubmit} disabled={isPending || !isValid}>
            {isPending ? "Adding..." : "Add Activity Name"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
