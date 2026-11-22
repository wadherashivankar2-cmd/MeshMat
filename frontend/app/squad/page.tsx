"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, UserPlus, Sparkles, AlertCircle } from "lucide-react";

export default function SquadPage() {
  const { session } = useAuth();

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Squad Roster</h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
          <p className="text-xs text-muted mt-1">
            Tactical positions, role claims, and individual struggle counts.
          </p>
        </div>

        {session && ["owner", "coach", "captain", "vice_captain"].includes(session.member.role) && (
          <Button variant="primary" size="sm" className="gap-1.5 self-start sm:self-auto">
            <UserPlus className="w-4 h-4" />
            <span>Add Player</span>
          </Button>
        )}
      </div>

      {/* Roster & Formation Preview Card */}
      <Card withTopBand withSheen>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <CardTitle>Tactical Formation & Players</CardTitle>
            </div>
            <Badge variant="default">4-4-2 Default</Badge>
          </div>
          <CardDescription>
            Starting XI and Bench reserves. Detailed interactive formation pitch and 3D flip cards active in Phase 7.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border/80 bg-surface-2/60 p-6 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-subtle text-primary border border-primary/20">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Interactive Tactical Pitch Scaffold Ready</h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              Navigation is verified. In Phase 7, the full Starting XI SVG pitch with coastal backdrop and 3D player badge flip cards renders here.
            </p>
            <div className="pt-2">
              <Link href="/intelligence">
                <Button variant="secondary" size="sm">
                  View Intelligence Diagnosis
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
