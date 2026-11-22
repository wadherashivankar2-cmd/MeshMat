"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Compass, GitFork, Activity, ArrowRight } from "lucide-react";

export default function IntelligencePage() {
  const { session } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Tactical Intelligence</h1>
            <Badge variant="primary" size="md">
              Diagnosis
            </Badge>
          </div>
          <p className="text-xs text-muted mt-1">
            Cypher pattern detection, real multi-hop graph evidence, and Action Board.
          </p>
        </div>
      </div>

      {/* Diagnosis & Explorer Card */}
      <Card withTopBand withSheen>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-primary" />
              <CardTitle>Team Pattern Diagnosis</CardTitle>
            </div>
            <Badge variant="good">Evidence: Moderate (3 Players)</Badge>
          </div>
          <CardDescription>
            Multi-hop Cypher traversal connects Centre-Back, Midfielder, and Winger struggles into one shared cause.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border/80 bg-surface-2/60 p-6 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent-subtle text-accent border border-accent/20">
              <GitFork className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Build-up Connectivity Weakness</h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              In Phase 8, the interactive 7-hop Graph Explorer with Cypher query drawer, interactive animated pitch, and Action Board fragments render here.
            </p>
            <div className="pt-2">
              <Link href="/training">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <span>View Training Ground Drills</span>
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
