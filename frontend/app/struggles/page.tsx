"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function StrugglesRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/improve");
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center select-none">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span className="text-sm font-semibold text-muted">
          Redirecting to Individual Player Improvement Lab...
        </span>
      </div>
    </div>
  );
}
