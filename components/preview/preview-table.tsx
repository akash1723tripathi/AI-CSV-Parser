"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { ArrowRight, Eye, Cpu } from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Progress } from "@/components/ui/progress";
import type { ParseResult, ImportResult } from "@/lib/types";

// ---------------------------------------------------------------------------
// Constants mirrored from lib/ai/extract.ts — used only for progress
// estimation, NOT for actual batching (that happens server-side).
// ---------------------------------------------------------------------------
const BATCH_SIZE = 25;
const MAX_CONCURRENCY = 8;
/** Observed average seconds per concurrent batch round */
const ESTIMATED_SECONDS_PER_ROUND = 28;
/** Progress bar update interval in milliseconds */
const TICK_MS = 200;
/** Maximum progress before the real response arrives */
const PROGRESS_CAP = 90;
/** Estimated row height in pixels for the virtualizer */
const ROW_HEIGHT_PX = 36;

interface PreviewTableProps {
  parseResult: ParseResult;
  onExtracted: (result: ImportResult) => void;
}

export function PreviewTable({ parseResult, onExtracted }: PreviewTableProps) {
  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [holdingAtCap, setHoldingAtCap] = useState(false);
  const { columns, rows, totalRows } = parseResult;

  // Refs for cleanup
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  // ---------- Virtualization setup ----------
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => ROW_HEIGHT_PX,
    overscan: 10,
  });

  // ---------- Cleanup on unmount ----------
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // ---------- Progress simulation ----------
  const startProgressSimulation = useCallback((rowCount: number) => {
    const batchCount = Math.ceil(rowCount / BATCH_SIZE);
    const rounds = Math.ceil(batchCount / MAX_CONCURRENCY);
    const estimatedDurationMs = rounds * ESTIMATED_SECONDS_PER_ROUND * 1000;

    // How much progress to add per tick to reach PROGRESS_CAP in estimatedDurationMs
    const totalTicks = estimatedDurationMs / TICK_MS;
    const incrementPerTick = PROGRESS_CAP / totalTicks;

    let currentProgress = 0;
    setProgress(0);
    setHoldingAtCap(false);

    timerRef.current = setInterval(() => {
      if (!mountedRef.current) return;

      currentProgress += incrementPerTick;
      if (currentProgress >= PROGRESS_CAP) {
        currentProgress = PROGRESS_CAP;
        setHoldingAtCap(true);
        // Stop incrementing — hold at cap until the real response arrives
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      }
      setProgress(Math.round(currentProgress));
    }, TICK_MS);
  }, []);

  const stopProgressSimulation = useCallback((success: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (success && mountedRef.current) {
      setProgress(100);
      setHoldingAtCap(false);
    }
  }, []);

  // ---------- AI extraction handler ----------
  const handleConfirm = async () => {
    setIsExtracting(true);
    startProgressSimulation(rows.length);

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
        stopProgressSimulation(false);
        if (mountedRef.current) setIsExtracting(false);
        return;
      }

      stopProgressSimulation(true);
      // Brief delay so the user sees the 100% state before transitioning
      await new Promise((r) => setTimeout(r, 400));
      onExtracted(json.data as ImportResult);
    } catch (err) {
      toast.error("Network error", {
        description: "Could not reach the extraction service. Please try again.",
      });
      console.error("[preview-table] fetch error:", err);
      stopProgressSimulation(false);
      if (mountedRef.current) setIsExtracting(false);
    }
  };

  const batchCount = Math.ceil(rows.length / BATCH_SIZE);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Eye className="w-5 h-5 text-primary" />
          Preview raw data
        </h2>
        <p className="text-sm text-muted-foreground">
          Showing all {rows.length} row{rows.length !== 1 ? "s" : ""}.
          Review your data, then click <span className="font-medium text-foreground">Confirm &amp; Import</span> to
          start AI mapping.
        </p>
      </div>

      {/* Virtualized scrollable table */}
      <div className="relative rounded-lg border border-border overflow-hidden">
        <div
          ref={scrollContainerRef}
          className="overflow-auto max-h-[380px]"
        >
          <table className="w-full text-sm border-collapse table-auto">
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
              {/* Top spacer — pushes visible rows to their correct scroll position */}
              {virtualizer.getVirtualItems().length > 0 && (
                <tr>
                  <td
                    style={{ height: `${virtualizer.getVirtualItems()[0]?.start ?? 0}px` }}
                    colSpan={columns.length + 1}
                  />
                </tr>
              )}

              {/* Visible rows — rendered in normal flow so column widths work */}
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index];
                return (
                  <tr
                    key={virtualRow.index}
                    data-index={virtualRow.index}
                    ref={(node) => virtualizer.measureElement(node)}
                    className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-2 text-muted-foreground text-xs font-mono w-10">
                      {virtualRow.index + 1}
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
                );
              })}

              {/* Bottom spacer — maintains correct total scroll height */}
              {virtualizer.getVirtualItems().length > 0 && (
                <tr>
                  <td
                    style={{
                      height: `${
                        virtualizer.getTotalSize() -
                        (virtualizer.getVirtualItems()[virtualizer.getVirtualItems().length - 1]
                          ?.end ?? 0)
                      }px`,
                    }}
                    colSpan={columns.length + 1}
                  />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm button + progress bar */}
      <div className="space-y-3">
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
        </div>

        {isExtracting && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Processing {rows.length} row{rows.length !== 1 ? "s" : ""} in{" "}
              {batchCount} batch{batchCount !== 1 ? "es" : ""}…
            </p>
            <div className="flex items-center gap-3">
              <Progress value={progress} className="h-2.5 flex-1" />
              <span className="text-xs font-medium text-muted-foreground tabular-nums w-10 text-right">
                {progress}%
              </span>
            </div>
            {holdingAtCap && (
              <p className="text-xs text-muted-foreground/80 animate-pulse">
                Still processing — larger files take longer
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
