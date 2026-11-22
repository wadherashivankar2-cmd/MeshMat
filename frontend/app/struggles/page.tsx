"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, PlusCircle, ArrowRight } from "lucide-react";

export default function StrugglesPage() {
  const { session } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tactical Struggles</h1>
            <Badge variant="warn" size="md">
              Evidence Log
            </Badge>
          </div>
          <p className="text-xs text-muted mt-1">
            Player struggle reports connected to the Relate tactical graph.
          </p>
        </div>

        <Button variant="primary" size="sm" className="gap-1.5 self-start sm:self-auto">
          <PlusCircle className="w-4 h-4" />
          <span>Report a Struggle</span>
        </Button>
      </div>

      {/* Overview Card */}
      <Card withTopBand withSheen>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warn" />
              <CardTitle>Struggles Intake & Privacy Filtering</CardTitle>
            </div>
            <Badge variant="default">Relate Graph</Badge>
          </div>
          <CardDescription>
            30-second rapid struggle intake flow with situation, phase, zone, and visibility controls (Private / Leaders / Team).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border/80 bg-surface-2/60 p-6 text-center space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Rapid Report Submission Flow Ready</h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              Navigation verified. In Phase 7, tap-to-select situations and symptom taxonomies will let players submit in under 30 seconds.
            </p>
            <div className="pt-2">
              <Link href="/intelligence">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <span>See How Graph Detects Patterns</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
