"use client";

import { useCallback, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { Upload, FileText, X, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

interface DropzoneProps {
  onFile: (file: File) => void;
  isLoading: boolean;
}

export function Dropzone({ onFile, isLoading }: DropzoneProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
      // Handle rejected files (wrong type or too large — caught by react-dropzone config)
      if (rejectedFiles.length > 0) {
        const err = rejectedFiles[0].errors[0];
        if (err.code === "file-too-large") {
          toast.error("File too large", {
            description: "Maximum file size is 5MB. Please upload a smaller CSV.",
          });
        } else if (err.code === "file-invalid-type") {
          toast.error("Invalid file type", {
            description: "Only .csv files are supported.",
          });
        } else {
          toast.error("File rejected", { description: err.message });
        }
        return;
      }

      const file = acceptedFiles[0];
      if (!file) return;

      // Client-side size check (belt-and-suspenders — react-dropzone also checks)
      if (file.size > MAX_FILE_SIZE) {
        toast.error("File too large", {
          description: `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)}MB. Maximum is 5MB.`,
        });
        return;
      }

      setSelectedFile(file);
      onFile(file);
    },
    [onFile]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"], "application/vnd.ms-excel": [".csv"] },
    maxFiles: 1,
    maxSize: MAX_FILE_SIZE,
    disabled: isLoading,
  });

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
  };

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative flex flex-col items-center justify-center w-full min-h-[220px] rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer select-none",
        "bg-muted/30 hover:bg-muted/50",
        isDragActive && !isDragReject && "border-primary bg-primary/5 scale-[1.01]",
        isDragReject && "border-destructive bg-destructive/5",
        !isDragActive && "border-border",
        isLoading && "pointer-events-none opacity-60",
        selectedFile && "border-primary/50 bg-primary/5"
      )}
    >
      <input {...getInputProps()} />

      {selectedFile ? (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10">
            <FileText className="w-6 h-6 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm text-foreground">{selectedFile.name}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </p>
          </div>
          {!isLoading && (
            <button
              onClick={clearFile}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
            >
              <X className="w-3 h-3" /> Remove
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <div
            className={cn(
              "flex items-center justify-center w-14 h-14 rounded-full border-2 transition-colors",
              isDragReject
                ? "border-destructive/50 bg-destructive/10"
                : "border-border bg-background"
            )}
          >
            {isDragReject ? (
              <AlertCircle className="w-7 h-7 text-destructive" />
            ) : (
              <Upload
                className={cn(
                  "w-7 h-7 transition-colors",
                  isDragActive ? "text-primary" : "text-muted-foreground"
                )}
              />
            )}
          </div>

          <div>
            <p className="font-semibold text-base text-foreground">
              {isDragActive
                ? isDragReject
                  ? "This file type is not supported"
                  : "Drop your CSV here"
                : "Drag & drop your CSV file"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              or <span className="text-primary font-medium">click to browse</span>
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            Supported file: .csv (max 5MB)
          </p>
        </div>
      )}
    </div>
  );
}
