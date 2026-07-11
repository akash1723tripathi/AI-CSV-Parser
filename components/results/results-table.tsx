"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from "lucide-react";
import { ImportSummary } from "./import-summary";
import type { ImportResult, CrmRecord } from "@/lib/types";

type CrmFieldKey = keyof CrmRecord;

// CRM fields in display order — typed as CrmFieldKey[] so JSX keys work (no symbols)
const CRM_FIELDS: CrmFieldKey[] = [
  "name",
  "email",
  "mobile_without_country_code",
  "country_code",
  "company",
  "city",
  "state",
  "country",
  "crm_status",
  "data_source",
  "created_at",
  "lead_owner",
  "crm_note",
  "possession_time",
  "description",
];

const FIELD_LABELS: Record<CrmFieldKey, string> = {
  created_at: "Created At",
  name: "Name",
  email: "Email",
  country_code: "CC",
  mobile_without_country_code: "Mobile",
  company: "Company",
  city: "City",
  state: "State",
  country: "Country",
  lead_owner: "Lead Owner",
  crm_status: "CRM Status",
  crm_note: "CRM Note",
  data_source: "Data Source",
  possession_time: "Possession",
  description: "Description",
};

const STATUS_COLORS: Record<string, string> = {
  GOOD_LEAD_FOLLOW_UP: "bg-green-500/10 text-green-600 dark:text-green-400",
  DID_NOT_CONNECT: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
  BAD_LEAD: "bg-red-500/10 text-red-600 dark:text-red-400",
  SALE_DONE: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
};

interface ResultsTableProps {
  result: ImportResult;
  onReset: () => void;
}

export function ResultsTable({ result, onReset }: ResultsTableProps) {
  const [showSkipped, setShowSkipped] = useState(false);
  const { imported, skipped } = result;

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-green-500" />
          Import complete
        </h2>
      </div>

      <ImportSummary result={result} />

      {/* Imported records table */}
      {imported.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            Imported records ({imported.length})
          </h3>

          <div className="rounded-lg border border-border overflow-hidden">
            <div className="overflow-auto max-h-[400px]">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold text-muted-foreground border-b border-border w-8">
                      #
                    </th>
                    {CRM_FIELDS.map((f: CrmFieldKey) => (
                      <th
                        key={String(f)}
                        className="px-3 py-2.5 text-left font-semibold text-muted-foreground border-b border-border whitespace-nowrap"
                      >
                        {FIELD_LABELS[f]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {imported.map((record, idx) => (
                    <tr
                      key={idx}
                      className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-3 py-2 text-muted-foreground font-mono">{idx + 1}</td>
                      {CRM_FIELDS.map((field: CrmFieldKey) => {
                        const value = (record as Record<string, string | null | undefined>)[field as string];
                        const isStatus = field === "crm_status";
                        const isSource = field === "data_source";
                        const isEmpty = !value;

                        return (
                          <td key={String(field)} className="px-3 py-2 max-w-[200px]">
                            {isStatus && value ? (
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[value] ?? "bg-muted text-muted-foreground"}`}
                              >
                                {value}
                              </span>
                            ) : isSource && value ? (
                              <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                                {value}
                              </span>
                            ) : isEmpty ? (
                              <span className="text-muted-foreground/40 italic">—</span>
                            ) : (
                              <span
                                className="block truncate text-foreground"
                                title={String(value)}
                              >
                                {String(value)}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-border rounded-lg">
          <XCircle className="w-8 h-8 text-muted-foreground/50 mb-2" />
          <p className="text-sm font-medium text-muted-foreground">No records were imported</p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            All rows were skipped. Check the skipped records below for details.
          </p>
        </div>
      )}

      {/* Skipped records (collapsible) */}
      {skipped.length > 0 && (
        <div className="space-y-3">
          <button
            onClick={() => setShowSkipped((s) => !s)}
            className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <XCircle className="w-4 h-4 text-destructive" />
            Skipped records ({skipped.length})
            {showSkipped ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showSkipped && (
            <div className="rounded-lg border border-destructive/20 overflow-hidden">
              <div className="overflow-auto max-h-[300px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-10 bg-destructive/5">
                    <tr>
                      <th className="px-3 py-2.5 text-left font-semibold text-muted-foreground border-b border-destructive/20 w-8">
                        #
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-muted-foreground border-b border-destructive/20">
                        Skip Reason
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold text-muted-foreground border-b border-destructive/20">
                        Raw Data (first 3 columns)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {skipped.map((s, idx) => {
                      const previewCols = Object.entries(s.row).slice(0, 3);
                      return (
                        <tr
                          key={idx}
                          className="border-b border-destructive/10 hover:bg-destructive/5 transition-colors"
                        >
                          <td className="px-3 py-2 text-muted-foreground font-mono">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <span className="inline-block px-2 py-0.5 rounded bg-destructive/10 text-destructive text-xs">
                              {s.reason}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {previewCols.map(([k, v]) => (
                              <span key={k} className="mr-3">
                                <span className="font-medium text-foreground/70">{k}:</span>{" "}
                                {v || <span className="italic opacity-50">empty</span>}
                              </span>
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Start over */}
      <button
        onClick={onReset}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all"
      >
        Import another CSV
      </button>
    </div>
  );
}
