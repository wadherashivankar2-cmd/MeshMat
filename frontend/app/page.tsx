"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import {
  Compass,
  KeyRound,
  Play,
  Sparkles,
  ArrowRight,
  GitFork,
  Dumbbell,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { motion } from "framer-motion";
import { InteractivePitch } from "@/components/pitch/interactive-pitch";

export default function HomePage() {
  const router = useRouter();
  const { session, loginDemo } = useAuth();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [jumpLoading, setJumpLoading] = useState(false);

  // 1-Click Fast Flow: "See the demo team's problem" (Result in 10 seconds)
  const handleSeeDemoProblem = async () => {
    setJumpLoading(true);
    try {
      await loginDemo("Demo Judge");
      router.push("/intelligence");
    } catch {
      // route anyway if demo session exists
      router.push("/intelligence");
    } finally {
      setJumpLoading(false);
    }
  };

  // Try demo button
  const handleTryDemo = async () => {
    setDemoLoading(true);
    try {
      await loginDemo("Demo Explorer");
      router.push("/squad");
    } catch {
      router.push("/squad");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col justify-between">
      {/* Hero Section */}
      <div className="max-w-5xl mx-auto px-4 pt-10 pb-16 sm:pt-16 sm:pb-20 space-y-10">
        {/* Active Session Notice Banner if already logged in */}
        {session && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between p-3.5 rounded-xl border border-primary/30 bg-primary-subtle text-foreground text-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
              <span>
                Active in <strong>{session.team.name}</strong> as <Badge variant="primary">{session.member.role}</Badge>
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => router.push("/intelligence")}
              className="gap-1 text-xs shrink-0"
            >
              <span>Go to Intelligence</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </motion.div>
        )}

        {/* Hero Title & Pitch */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/30 bg-primary-subtle text-primary text-xs font-mono font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>RELATE GRAPH REASONING</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl sm:text-5xl font-black tracking-tight text-foreground"
          >
            Connected Football Intelligence
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-sm sm:text-base text-muted max-w-xl mx-auto leading-relaxed"
          >
            Players report separate struggles. Relate Cypher traverses the graph to find the team's shared tactical problem.
          </motion.p>
        </div>

        {/* Fast Action Primary CTA (Result in 10 seconds) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="max-w-md mx-auto"
        >
          <Button
            variant="primary"
            size="lg"
            loading={jumpLoading}
            onClick={handleSeeDemoProblem}
            className="w-full text-base font-bold shadow-lg shadow-primary/20 gap-2 h-14"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>See the demo team's problem</span>
          </Button>
          <p className="text-center text-[11px] text-muted mt-2">
            Instant 1-click jump into Apex FC diagnosis with live Relate graph.
          </p>
        </motion.div>

        {/* The 3 Big Entry Screen Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="pt-4"
        >
          <div className="text-center pb-4">
            <span className="text-xs uppercase font-mono font-semibold text-muted tracking-wider">
              Or Choose Your Entry Mode
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {/* Button 1: Start free */}
            <Card
              withTopBand
              bandColor="var(--chart-1)"
              className="hover:border-primary/50 transition-colors cursor-pointer text-left"
              onClick={() => setCreateModalOpen(true)}
            >
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-primary-subtle text-primary border border-primary/20 flex items-center justify-center mb-1">
                  <Sparkles className="w-5 h-5" />
                </div>
                <CardTitle>Start Free</CardTitle>
                <CardDescription>
                  Create team. Get private team code and owner key.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" size="sm" className="w-full text-xs">
                  Create Team
                </Button>
              </CardContent>
            </Card>

            {/* Button 2: Join with code */}
            <Card
              withTopBand
              bandColor="var(--chart-2)"
              className="hover:border-accent/50 transition-colors cursor-pointer text-left"
              onClick={() => setJoinModalOpen(true)}
            >
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-accent-subtle text-accent border border-accent/20 flex items-center justify-center mb-1">
                  <KeyRound className="w-5 h-5" />
                </div>
                <CardTitle>Join With Code</CardTitle>
                <CardDescription>
                  Enter code from your coach or captain.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" size="sm" className="w-full text-xs">
                  Enter Code
                </Button>
              </CardContent>
            </Card>

            {/* Button 3: Try demo */}
            <Card
              withTopBand
              bandColor="var(--chart-3)"
              className="hover:border-warn/50 transition-colors cursor-pointer text-left"
              onClick={handleTryDemo}
            >
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-warn/10 text-warn border border-warn/20 flex items-center justify-center mb-1">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <CardTitle>Try Demo</CardTitle>
                <CardDescription>
                  Apex FC seeded team with judge role switcher.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" size="sm" loading={demoLoading} className="w-full text-xs">
                  Launch Demo
                </Button>
              </CardContent>
            </Card>
          </div>
        </motion.div>

        {/* Live Interactive Pitch Showcase Demo */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="pt-8 space-y-4"
        >
          <div className="text-center space-y-1">
            <span className="text-xs uppercase font-mono font-semibold text-primary tracking-wider">
              Interactive Pitch Demo
            </span>
            <h2 className="text-2xl font-black tracking-tight text-foreground">
              Tactical Fixes Brought to Life
            </h2>
            <p className="text-xs text-muted max-w-lg mx-auto">
              Switch between <strong>Now</strong> and <strong>Fix</strong> shapes, tap <strong>Play</strong> to follow numbered passing lanes, and tap any token for 12-word instructions.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-3xl border border-border bg-surface/50 shadow-2xl backdrop-blur-md">
            <InteractivePitch
              adjustmentId="adj_drop_dm"
              showAdjustmentPicker={true}
            />
          </div>
        </motion.div>

        {/* Core Loop Feature Highlights (Cards max 12 words) */}
        <div className="pt-10">
          <div className="text-center pb-6">
            <span className="text-xs uppercase font-mono font-semibold text-muted tracking-wider">
              The Connected Intelligence Loop
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card withTopBand bandColor="var(--chart-1)">
              <CardHeader>
                <GitFork className="w-5 h-5 text-primary mb-1" />
                <CardTitle className="text-base">Multi-Hop Traversal</CardTitle>
                <CardDescription>
                  Separate player reports connect to shared team patterns via Cypher.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card withTopBand bandColor="var(--chart-2)">
              <CardHeader>
                <Compass className="w-5 h-5 text-accent mb-1" />
                <CardTitle className="text-base">Pitch Tactical Fixes</CardTitle>
                <CardDescription>
                  Live SVG pitch shows Now vs Fix formation passing lanes.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card withTopBand bandColor="var(--chart-4)">
              <CardHeader>
                <Dumbbell className="w-5 h-5 text-purple-400 mb-1" />
                <CardTitle className="text-base">Action & Training</CardTitle>
                <CardDescription>
                  Action Board fragments and graph-linked practice drills build habits.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border/60 py-6 px-4 text-center text-xs text-muted">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>MeshMat &copy; 2026 — Built on Relate Embedded Graph</span>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span>Cypher 25</span>
            <span>&bull;</span>
            <span>Mobile-First 390px</span>
            <span>&bull;</span>
            <span>Deterministic Graph</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CreateTeamModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} />
      <JoinTeamModal isOpen={joinModalOpen} onClose={() => setJoinModalOpen(false)} />
    </main>
  );
}
