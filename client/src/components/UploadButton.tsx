import { Upload } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogTrigger } from "./ui/dialog";

const loadUploadDialog = () => import("./UploadDialogContent");
const UploadDialogContent = lazy(() =>
  loadUploadDialog().then((m) => ({ default: m.UploadDialogContent }))
);

export const UploadButton = () => {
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
          className="flex-1 sm:flex-none"
          aria-label="Upload"
          onPointerEnter={() => void loadUploadDialog()}
          onFocus={() => void loadUploadDialog()}
        >
          <Upload className="size-4 sm:mr-2" aria-hidden="true" />
          <span className="hidden sm:inline">Upload</span>
        </Button>
      </DialogTrigger>
      {hasOpened && (
        <Suspense fallback={null}>
          <UploadDialogContent />
        </Suspense>
      )}
    </Dialog>
  );
};
