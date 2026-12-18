import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Squad Board — MeshMat",
  description:
    "Manage your squad roster, assign formations across 5v5 to 11v11 pitches, and tune player attributes and matchday availability.",
};

export default function SquadLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
