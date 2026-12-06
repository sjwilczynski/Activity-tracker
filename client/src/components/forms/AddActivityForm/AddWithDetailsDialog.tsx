import { Plus } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import type { ActivityRecordWithId } from "../../../data";
import { Button } from "../../ui/button";
import { Dialog, DialogTrigger } from "../../ui/dialog";

const loadDetailsForm = () => import("./AddWithDetailsFormBody");
const AddWithDetailsFormBody = lazy(() =>
  loadDetailsForm().then((m) => ({ default: m.AddWithDetailsFormBody }))
);

type Props = {
  lastActivity: ActivityRecordWithId | undefined;
};

export function AddWithDetailsDialog({ lastActivity }: Props) {
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) setHasOpened(true);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onPointerEnter={() => void loadDetailsForm()}
          onFocus={() => void loadDetailsForm()}
        >
          <Plus className="size-4 mr-2" />
          Add with Details
        </Button>
      </DialogTrigger>
      {hasOpened && (
        <Suspense fallback={null}>
          <AddWithDetailsFormBody lastActivity={lastActivity} />
        </Suspense>
      )}
    </Dialog>
  );
}
