import type { Metadata } from "next";
import { HomeView } from "@/components/home/home-view";

export const metadata: Metadata = {
  title: "MeshMat — Grassroots Football Tactical Board & Match Simulator",
  description:
    "Build your matchday squad, explore connected tactical patterns, and simulate passing and shooting decisions on an interactive pitch.",
};

export default function HomePage() {
  return <HomeView />;
}
