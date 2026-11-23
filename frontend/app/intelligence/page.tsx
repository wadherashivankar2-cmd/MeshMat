"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { TacticalLoader } from "@/components/tactical-loader";

export default function IntelligencePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/simulate?tab=rangnick");
  }, [router]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <TacticalLoader
        isLoading={true}
        delayMs={0}
        label="Redirecting to Coach Rangnick Tactical Intelligence..."
      />
    </div>
  );
}
