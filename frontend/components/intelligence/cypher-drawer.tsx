"use client";

import React, { useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Copy, Check, Terminal, Database, CheckCircle2 } from "lucide-react";

interface CypherDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cypherQuery: string;
  title?: string;
  description?: string;
}

export function CypherDrawer({
  isOpen,
  onClose,
  cypherQuery,
  title = "Relate Cypher Query",
  description = "The exact parameterized Cypher query executed against the Relate graph database.",
}: CypherDrawerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(cypherQuery);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title} description={description}>
      <div className="space-y-4 pt-1">
        {/* Transparency callout */}
        <div className="p-3 rounded-xl border border-primary/30 bg-primary/10 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground">
            <Database className="w-4 h-4 text-primary shrink-0" />
            <span>
              Real Relate database query &bull; No LLM hallucination &bull; Scoped by session <code>teamId</code>
            </span>
          </div>
        </div>

        {/* Code block with syntax-like appearance */}
        <div className="relative rounded-xl border border-border bg-slate-950 p-4 font-mono text-xs text-slate-100 overflow-x-auto shadow-inner">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-slate-400 text-[11px]">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-primary" />
              <span>Cypher 25 Query</span>
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="h-7 px-2 text-[11px] border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 gap-1"
            >
              {copied ? <Check className="w-3 h-3 text-good" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </Button>
          </div>

          <pre className="whitespace-pre-wrap leading-relaxed text-[11px] text-emerald-400 font-mono">
            {cypherQuery || "// No query provided"}
          </pre>
        </div>

        {/* Query Architecture Explanation */}
        <div className="rounded-xl border border-border bg-surface-2/60 p-3.5 space-y-2 text-xs text-muted">
          <span className="font-semibold text-foreground block">Query Mechanics:</span>
          <ul className="space-y-1 list-disc list-inside text-[11px]">
            <li>
              <strong>Multi-Hop Traversal:</strong> Connects Player &rarr; Report &rarr; Symptom &rarr; Pattern &rarr; Adjustment &rarr; Principle &rarr; Drill.
            </li>
            <li>
              <strong>Evidence Rule:</strong> Filters <code>r.visibility IN ['leaders', 'team']</code> (Private reports strictly excluded).
            </li>
            <li>
              <strong>Distinct Aggregation:</strong> Computes <code>count(DISTINCT p.id)</code> ensuring multiple reports from one player cannot inflate counts.
            </li>
            <li>
              <strong>Threshold Enforcement:</strong> Enforces <code>playerCount &gt;= 3</code> and <code>symptomCount &gt;= 2</code>.
            </li>
          </ul>
        </div>
      </div>
    </BottomSheet>
  );
}
