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
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 sm:pt-16 sm:pb-24 space-y-12">
        {/* Active Session Notice Banner if already logged in */}
        {session?.team && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between p-5 rounded-3xl border border-primary/40 bg-primary-subtle text-foreground text-sm sm:text-base shadow-xl backdrop-blur-xl"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-primary shrink-0" />
              <span className="text-base font-medium">
                Active in <strong>{session.team.name}</strong> as <Badge variant="primary" size="md">{session.member?.role ?? "Player"}</Badge>
              </span>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={() => router.push("/intelligence")}
              className="gap-2 text-sm shrink-0 font-black shadow-lg"
            >
              <span>Go to Intelligence</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </motion.div>
        )}

        {/* Hero Title & Pitch */}
        <div className="text-center space-y-6 max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-primary/40 bg-primary-subtle text-primary text-xs sm:text-sm font-mono font-bold shadow-md"
          >
            <Sparkles className="w-4 h-4" />
            <span>RELATE GRAPH REASONING & TACTICAL AI</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.06]"
          >
            Connected Football Intelligence
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-lg sm:text-2xl text-muted max-w-3xl mx-auto leading-relaxed font-normal"
          >
            Players report separate struggles. Relate Cypher traverses the graph to diagnose your team's shared tactical problem.
          </motion.p>
        </div>

        {/* Fast Action Primary CTA (Result in 10 seconds) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="max-w-lg mx-auto"
        >
          <Button
            variant="primary"
            size="lg"
            loading={jumpLoading}
            onClick={handleSeeDemoProblem}
            className="w-full text-lg font-black shadow-xl shadow-primary/25 gap-2.5 h-16 rounded-2xl"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>See the demo team's problem</span>
          </Button>
          <p className="text-center text-xs text-muted mt-2.5">
            Instant 1-click jump into Apex FC diagnosis with live Relate graph.
          </p>
        </motion.div>

        {/* The 3 Big Entry Screen Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="pt-6"
        >
          <div className="text-center pb-5">
            <span className="text-xs uppercase font-mono font-bold text-muted tracking-wider">
              Or Choose Your Entry Mode
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* Button 1: Start free */}
            <Card
              withTopBand
              bandColor="var(--chart-1)"
              interactive
              className="text-left"
              onClick={() => setCreateModalOpen(true)}
            >
              <CardHeader className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary border border-primary/30 flex items-center justify-center mb-2 shadow-sm">
                  <Sparkles className="w-6 h-6" />
                </div>
                <CardTitle className="text-2xl font-black">Start Free</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Create team. Get private team code and owner key.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-11">
                  Create Team
                </Button>
              </CardContent>
            </Card>

            {/* Button 2: Join with code */}
            <Card
              withTopBand
              bandColor="var(--chart-2)"
              interactive
              className="text-left"
              onClick={() => setJoinModalOpen(true)}
            >
              <CardHeader className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-accent-subtle text-accent border border-accent/30 flex items-center justify-center mb-2 shadow-sm">
                  <KeyRound className="w-6 h-6" />
                </div>
                <CardTitle className="text-2xl font-black">Join With Code</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Enter code from your coach or captain.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-11">
                  Enter Code
                </Button>
              </CardContent>
            </Card>

            {/* Button 3: Try demo */}
            <Card
              withTopBand
              bandColor="var(--chart-3)"
              interactive
              className="text-left"
              onClick={handleTryDemo}
            >
              <CardHeader className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-warn/15 text-warn border border-warn/30 flex items-center justify-center mb-2 shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <CardTitle className="text-2xl font-black">Try Demo</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Apex FC seeded team with judge role switcher.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" loading={demoLoading} className="w-full text-xs font-bold h-11">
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
