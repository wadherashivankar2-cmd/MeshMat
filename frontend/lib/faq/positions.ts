import type { FaqGroup } from "./types";

const POSITION_TO_GROUP: Record<string, FaqGroup> = {
  GK: "GK",
  CB: "CB",
  LCB: "CB",
  RCB: "CB",
  LB: "FB",
  RB: "FB",
  LWB: "FB",
  RWB: "FB",
  DM: "DM",
  CDM: "DM",
  LDM: "DM",
  RDM: "DM",
  CM: "CM",
  LCM: "CM",
  RCM: "CM",
  AM: "AM",
  CAM: "AM",
  LAM: "AM",
  RAM: "AM",
  LM: "WIDE",
  RM: "WIDE",
  LW: "WIDE",
  RW: "WIDE",
  LF: "WIDE",
  RF: "WIDE",
  SS: "ST",
  CF: "ST",
  ST: "ST",
};

export function mapPositionToFaqGroup(position?: string | null): FaqGroup {
  if (!position) return "CM";
  const normalized = position.trim().toUpperCase();
  return POSITION_TO_GROUP[normalized] ?? "CM";
}
