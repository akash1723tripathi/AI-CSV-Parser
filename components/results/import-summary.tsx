"use client";

import { CheckCircle, XCircle, TrendingUp } from "lucide-react";
import type { ImportResult } from "@/lib/types";

interface ImportSummaryProps {
  result: ImportResult;
}

export function ImportSummary({ result }: ImportSummaryProps) {
  const { totalImported, totalSkipped } = result;
  const total = totalImported + totalSkipped;
  const successRate = total > 0 ? Math.round((totalImported / total) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {/* Total Imported */}
      <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-green-500/10">
          <CheckCircle className="w-5 h-5 text-green-500" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{totalImported}</p>
          <p className="text-xs text-muted-foreground">Records imported</p>
        </div>
      </div>

      {/* Total Skipped */}
      <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-destructive/10">
          <XCircle className="w-5 h-5 text-destructive" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{totalSkipped}</p>
          <p className="text-xs text-muted-foreground">Records skipped</p>
        </div>
      </div>

      {/* Success Rate */}
      <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
          <TrendingUp className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground">{successRate}%</p>
          <p className="text-xs text-muted-foreground">Success rate</p>
        </div>
      </div>
    </div>
  );
}
