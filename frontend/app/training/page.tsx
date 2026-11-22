"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Target, Clock, Dumbbell, ArrowLeft } from "lucide-react";

export default function TrainingPage() {
  const { session } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Training Ground</h1>
            <Badge variant="accent" size="md">
              Drill Sessions
            </Badge>
          </div>
          <p className="text-xs text-muted mt-1">
            Graph-selected practice drills linked directly to detected team patterns.
          </p>
        </div>
      </div>

      {/* Session Plan Card */}
      <Card withTopBand withSheen>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-accent" />
              <CardTitle>Session Plan Timeline</CardTitle>
            </div>
            <Badge variant="default">60 Min Session</Badge>
          </div>
          <CardDescription>
            Warmup, Main Phase (Rondos / Positional Play), and Match Application.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border/80 bg-surface-2/60 p-6 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-subtle text-primary border border-primary/20">
              <Dumbbell className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Graph-Linked Drills Scaffold Ready</h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              Navigation verified. In Phase 10, interactive setup diagrams (cones, players, passing lines) and structured coaching points render here.
            </p>
            <div className="pt-2">
              <Link href="/intelligence">
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Intelligence</span>
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
