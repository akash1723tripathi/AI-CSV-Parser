"use client";

// ---------------------------------------------------------------------------
// State management rationale: plain useState, no Zustand/Context/Redux.
//
// This is a linear 4-step wizard with ~3 pieces of state:
//   - step (number 1-4)
//   - parseResult (from /api/import/parse)
//   - importResult (from /api/import/extract)
//
// That's it. Adding a state library would introduce boilerplate (store setup,
// selectors, actions) with zero benefit. useState is the right tool for
// co-located, non-shared, non-persisted UI state.
// ---------------------------------------------------------------------------

import { useState } from "react";
import { UploadStep } from "@/components/upload/upload-step";
import { PreviewTable } from "@/components/preview/preview-table";
import { ResultsTable } from "@/components/results/results-table";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ParseResult, ImportResult } from "@/lib/types";

type Step = 1 | 2 | 3;

const STEPS = [
  { id: 1 as Step, label: "Upload" },
  { id: 2 as Step, label: "Preview" },
  { id: 3 as Step, label: "Results" },
];

export default function Home() {
  const [step, setStep] = useState<Step>(1);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  // Step 1 → 2: CSV parsed successfully
  const handleParsed = (result: ParseResult) => {
    setParseResult(result);
    setStep(2);
  };

  // Step 2 → 3: AI extraction complete
  const handleExtracted = (result: ImportResult) => {
    setImportResult(result);
    setStep(3);
  };

  // Reset to step 1
  const handleReset = () => {
    setParseResult(null);
    setImportResult(null);
    setStep(1);
  };

  return (
    <main className="min-h-screen bg-background">
      {/* Top gradient accent */}
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-violet-500 to-pink-500" />

      <div className="max-w-4xl mx-auto px-4 py-12 sm:py-16">
        {/* Hero header */}
        <div className="text-center space-y-3 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered CSV Importer
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
            Import any CSV into your CRM
          </h1>
          <p className="text-base text-muted-foreground max-w-xl mx-auto">
            Upload a CSV with any column names. Our AI automatically maps your data to the
            CRM schema — no manual field matching required.
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {STEPS.map((s, idx) => {
            const isCompleted = step > s.id;
            const isCurrent = step === s.id;
            const isLast = idx === STEPS.length - 1;

            return (
              <div key={s.id} className="flex items-center">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={cn(
                      "flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold border-2 transition-all duration-300",
                      isCompleted
                        ? "bg-primary border-primary text-primary-foreground"
                        : isCurrent
                        ? "border-primary text-primary bg-primary/10"
                        : "border-border text-muted-foreground bg-background"
                    )}
                  >
                    {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : s.id}
                  </div>
                  <span
                    className={cn(
                      "text-xs font-medium transition-colors",
                      isCurrent || isCompleted ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {s.label}
                  </span>
                </div>

                {!isLast && (
                  <div
                    className={cn(
                      "h-0.5 w-16 sm:w-24 mx-2 mb-5 rounded-full transition-colors duration-500",
                      step > s.id ? "bg-primary" : "bg-border"
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Step content card */}
        <div className="rounded-2xl border border-border bg-card shadow-sm p-6 sm:p-8">
          {step === 1 && <UploadStep onParsed={handleParsed} />}

          {step === 2 && parseResult && (
            <PreviewTable parseResult={parseResult} onExtracted={handleExtracted} />
          )}

          {step === 3 && importResult && (
            <ResultsTable result={importResult} onReset={handleReset} />
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          Powered by Gemini 3.1 Flash Lite · CRM Importer
        </p>
      </div>
    </main>
  );
}
