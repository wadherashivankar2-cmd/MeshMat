"use client";

import { motion } from "framer-motion";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md space-y-4"
      >
        <div className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 border border-emerald-500/20">
          Football Intelligence Graph
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">MeshMat</h1>
        <p className="text-sm text-slate-400">
          Transforming scattered struggle reports into connected team tactical patterns.
        </p>
      </motion.div>
    </main>
  );
}
