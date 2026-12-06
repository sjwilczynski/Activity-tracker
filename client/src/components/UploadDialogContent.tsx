import { FileUploadForm } from "./forms/FileUploadForm";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export function UploadDialogContent() {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Import Data</DialogTitle>
        <DialogDescription>
          Select a JSON file containing activities, categories, and optionally
          preferences
        </DialogDescription>
      </DialogHeader>
      <FileUploadForm />
    </DialogContent>
  );
}
