"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Eye, Cpu } from "lucide-react";
import type { ParseResult, ImportResult } from "@/lib/types";

interface PreviewTableProps {
  parseResult: ParseResult;
  onExtracted: (result: ImportResult) => void;
}

export function PreviewTable({ parseResult, onExtracted }: PreviewTableProps) {
  const [isExtracting, setIsExtracting] = useState(false);
  const { columns, rows, totalRows } = parseResult;

  // Show at most 10 rows in preview to keep UI snappy
  const previewRows = rows.slice(0, 10);

  const handleConfirm = async () => {
    // IMPORTANT: AI is called HERE and only HERE — the preview step never touches the AI
    setIsExtracting(true);

    try {
      const res = await fetch("/api/import/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        console.error("[preview-table] Extraction failed:", json.error, json.details);
        toast.error("Extraction failed", {
          description: json.details 
            ? `${json.error} Details: ${json.details.slice(0, 100)}...`
            : (json.error ?? "An unexpected error occurred."),
        });
        setIsExtracting(false);
        return;
      }

      onExtracted(json.data as ImportResult);
    } catch (err) {
      toast.error("Network error", {
        description: "Could not reach the extraction service. Please try again.",
      });
      console.error("[preview-table] fetch error:", err);
      setIsExtracting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Eye className="w-5 h-5 text-primary" />
          Preview raw data
        </h2>
        <p className="text-sm text-muted-foreground">
          Showing the first {previewRows.length} of {totalRows} row{totalRows !== 1 ? "s" : ""}.
          Review your data, then click <span className="font-medium text-foreground">Confirm & Import</span> to
          start AI mapping.
        </p>
      </div>

      {/* Scrollable table */}
      <div className="relative rounded-lg border border-border overflow-hidden">
        <div className="overflow-auto max-h-[380px]">
          <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-muted-foreground text-xs border-b border-border w-10">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-2.5 text-left font-semibold text-muted-foreground text-xs border-b border-border whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewRows.map((row, idx) => (
                <tr
                  key={idx}
                  className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                >
                  <td className="px-3 py-2 text-muted-foreground text-xs font-mono">
                    {idx + 1}
                  </td>
                  {columns.map((col) => (
                    <td
                      key={col}
                      className="px-3 py-2 text-foreground max-w-[200px] truncate"
                      title={row[col] ?? undefined}
                    >
                      {row[col] || (
                        <span className="text-muted-foreground/50 italic text-xs">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalRows > 10 && (
          <div className="px-4 py-2 bg-muted/30 border-t border-border text-xs text-muted-foreground">
            + {totalRows - 10} more rows not shown in preview (all {totalRows} rows will be imported)
          </div>
        )}
      </div>

      {/* Confirm button + loading state */}
      <div className="flex items-center gap-4">
        <button
          onClick={handleConfirm}
          disabled={isExtracting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:bg-primary/90 disabled:opacity-60 disabled:pointer-events-none transition-all duration-150 shadow-sm"
        >
          {isExtracting ? (
            <>
              <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              AI is mapping your data…
            </>
          ) : (
            <>
              <Cpu className="w-4 h-4" />
              Confirm &amp; Import
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {isExtracting && (
          <p className="text-xs text-muted-foreground animate-pulse">
            This may take up to 60 seconds for large files…
          </p>
        )}
      </div>
    </div>
  );
}
