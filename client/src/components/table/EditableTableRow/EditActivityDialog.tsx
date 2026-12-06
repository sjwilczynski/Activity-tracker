import { Pencil } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import type { ActivityRecordWithId } from "../../../data";
import { Button } from "../../ui/button";
import { Dialog, DialogTrigger } from "../../ui/dialog";

const loadEditForm = () => import("./EditActivityFormBody");
const EditActivityFormBody = lazy(() =>
  loadEditForm().then((m) => ({ default: m.EditActivityFormBody }))
);

type Props = {
  record: ActivityRecordWithId;
  disabled?: boolean;
};

export const EditActivityButton = ({ record, disabled }: Props) => {
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) setHasOpened(true);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-primary/10! hover:text-primary! hover:scale-110 active:scale-95 transition-all duration-150"
          disabled={disabled}
          onPointerEnter={() => void loadEditForm()}
          onFocus={() => void loadEditForm()}
        >
          <Pencil />
          <span className="sr-only">Edit</span>
        </Button>
      </DialogTrigger>
      {hasOpened && (
        <Suspense fallback={null}>
          <EditActivityFormBody record={record} />
        </Suspense>
      )}
    </Dialog>
  );
};
