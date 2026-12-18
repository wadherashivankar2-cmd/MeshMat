import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Training Ground — MeshMat",
  description:
    "Schedule coaching sessions, select targeted football drills, and track squad preparation on the Training Ground.",
};

export default function TrainingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
