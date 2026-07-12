"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dropzone } from "./dropzone";
import { Download, Sparkles, AlertCircle } from "lucide-react";
import type { ParseResult } from "@/lib/types";

interface UploadStepProps {
  onParsed: (result: ParseResult) => void;
}

export function UploadStep({ onParsed }: UploadStepProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleFile = async (file: File) => {
    setIsLoading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/import/parse", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        toast.error("CSV parsing failed", {
          description: json.error ?? "An unexpected error occurred.",
        });
        setIsLoading(false);
        return;
      }

      // Surface any non-fatal warnings as info toasts
      if (json.data.warnings?.length > 0) {
        json.data.warnings.forEach((w: string) => {
          toast.warning("CSV Warning", { description: w });
        });
      }

      // Warn the user if rows were truncated to the 200-row cap
      const originalTotal: number | undefined = json.data.totalRowsOriginal;
      if (originalTotal && originalTotal > 200) {
        toast.warning("Large CSV detected", {
          description: `This CSV has ${originalTotal} rows; only the first 200 will be processed.`,
          duration: 8000,
        });
      }

      onParsed(json.data as ParseResult);
    } catch (err) {
      toast.error("Network error", {
        description: "Could not reach the server. Check your connection.",
      });
      console.error("[upload-step] fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          Upload your CSV
        </h2>
        <p className="text-sm text-muted-foreground">
          Any CSV format works — Facebook leads, Google Ads exports, manual spreadsheets.
          Our AI will map the columns to the CRM schema automatically.
        </p>
      </div>

      {/* Dropzone */}
      <Dropzone onFile={handleFile} isLoading={isLoading} />

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Parsing CSV...
        </div>
      )}

      {/* Sample CSV download */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/40 border border-border">
        <AlertCircle className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium text-foreground">Need a sample file?</p>
          <p className="text-xs text-muted-foreground">
            Download our sample CSV to see the kind of messy, real-world lead data this importer handles —
            multiple emails, ambiguous dates, mixed country codes, and more.
          </p>
          <a
            href="/sample-lead-export.csv"
            download
            className="inline-flex items-center gap-1.5 mt-2 text-xs font-medium text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="w-3.5 h-3.5" />
            Download sample-lead-export.csv
          </a>
        </div>
      </div>
    </div>
  );
}
