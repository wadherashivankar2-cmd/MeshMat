import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Match Simulator — MeshMat",
  description:
    "Simulate pass lanes, through-balls, and shots against tactical defensive blocks with calibrated probabilities and replay.",
};

export default function SimulateLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
