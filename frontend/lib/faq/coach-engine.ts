import { findBestDrill, getDrillById, type DrillDefinition } from "@/lib/drills-catalog";
import { getLocalizedDrill } from "@/lib/drills-translations";
import { TACTICAL_ADJUSTMENTS } from "@/lib/tactical-adjustments";
import { loadFilledTopicEntries } from "./topics/loader";
import { buildTopicSearchIndex, searchTopicIndex } from "./topics/search";
import { mapPositionToFaqGroup } from "./positions";
import type { FaqGroup } from "./types";

export interface CoachContextInput {
  query: string;
  position?: string;
  faqGroup?: FaqGroup;
  language?: string;
}

export interface StructuredCoachAnswer {
  headline: string;
  immediateAction: string;
  bodyShape: string;
  communicationCue: string;
  recommendedDrill: string;
  fullResponse: string;
  matchedTopicId?: string;
  matchedDrillId?: string;
}

interface SectionLabels {
  immediate: string;
  bodyShape: string;
  communication: string;
  drill: string;
}

const SECTION_LABELS: Record<string, SectionLabels> = {
  en: {
    immediate: "1. Immediate Action",
    bodyShape: "2. Body Shape & Positioning",
    communication: "3. Communication Cue",
    drill: "4. Recommended Drill",
  },
  de: {
    immediate: "1. Sofortige Aktion",
    bodyShape: "2. Körperhaltung & Stellungsspiel",
    communication: "3. Kommunikationssignal",
    drill: "4. Empfohlene Übung",
  },
  es: {
    immediate: "1. Acción Inmediata",
    bodyShape: "2. Perfil Corporal y Posición",
    communication: "3. Señal de Comunicación",
    drill: "4. Ejercicio Recomendado",
  },
  fr: {
    immediate: "1. Action Immédiate",
    bodyShape: "2. Posture et Placement",
    communication: "3. Consigne de Communication",
    drill: "4. Exercice Recommandé",
  },
  it: {
    immediate: "1. Azione Immediata",
    bodyShape: "2. Postura e Posizionamento",
    communication: "3. Segnale di Comunicazione",
    drill: "4. Esercizio Consigliato",
  },
  pt: {
    immediate: "1. Ação Imediata",
    bodyShape: "2. Postura e Posicionamento",
    communication: "3. Sinal de Comunicação",
    drill: "4. Treino Recomendado",
  },
  ar: {
    immediate: "1. الإجراء الفوري",
    bodyShape: "2. وضعية الجسم والتمركز",
    communication: "3. إشارة التواصل",
    drill: "4. التمرين الموصى به",
  },
  ur: {
    immediate: "1. فوری اقدام",
    bodyShape: "2. جسمانی زاویہ اور پوزیشننگ",
    communication: "3. رابطے کا اشارہ",
    drill: "4. تجویز کردہ ڈرل",
  },
  hi: {
    immediate: "1. तुरंत कार्रवाई",
    bodyShape: "2. बॉडी शेप और पोजीशनिंग",
    communication: "3. कम्युनिकेशन क्यू",
    drill: "4. अनुशंसित ड्रिल",
  },
};

function resolveLangPrefix(language?: string): string {
  const lower = (language || "en").toLowerCase();
  if (lower.startsWith("de") || lower.includes("german")) return "de";
  if (lower.startsWith("es") || lower.includes("spanish")) return "es";
  if (lower.startsWith("fr") || lower.includes("french")) return "fr";
  if (lower.startsWith("it") || lower.includes("italian")) return "it";
  if (lower.startsWith("pt") || lower.includes("portuguese")) return "pt";
  if (lower.startsWith("ar") || lower.includes("arabic")) return "ar";
  if (lower.startsWith("ur") || lower.includes("urdu")) return "ur";
  if (lower.startsWith("hi") || lower.includes("hindi")) return "hi";
  return "en";
}

interface PositionCoachProfile {
  label: string;
  bodyShape: string;
  commCue: string;
  defaultDrillId: string;
  relatePrinciple: string;
}

const POSITION_PROFILES: Record<FaqGroup, PositionCoachProfile> = {
  GK: {
    label: "Goalkeeper (GK)",
    bodyShape:
      "Set a balanced, knees-bent ready stance off your line along the ball-to-goal bisector; keep hands relaxed at waist height and shoulders angled toward the active flank.",
    commCue:
      'Call "Keeper!" early and decisively on claimable crosses, or "Away!" and "Step up!" to organize the back four.',
    defaultDrillId: "first-touch",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_01.instruction,
  },
  CB: {
    label: "Centre-Back (CB)",
    bodyShape:
      "Stay side-on, goal-side, and staggered with your CB partner (one presses, one covers depth); open your hips early to receive on your back foot and split the front press.",
    commCue:
      'Use sharp, two-word commands: "Line up!", "Drop!", "Hold!", or "Switch!" when releasing the weak-side fullback.',
    defaultDrillId: "aerial-duels",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_03.instruction,
  },
  FB: {
    label: "Fullback (LB/RB)",
    bodyShape:
      "Angle your body at 45 degrees toward the pitch interior when defending 1v1 to force the winger onto the touchline; when building up, receive on your front foot facing inside.",
    commCue:
      'Shout "Force outside!" on defensive 1v1s and "Man on!" or "Overlap!" when supporting the wide channel.',
    defaultDrillId: "1v1-defending",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_invert_fb.playerInstructions.ply_05?.instruction || "Step into midfield channel on build-up.",
  },
  DM: {
    label: "Defensive Midfielder (DM)",
    bodyShape:
      "Scan both shoulders twice before the ball arrives, drop between CBs to escape cover shadows, and receive on the half-turn to play forward or switch flanks cleanly.",
    commCue:
      'Call "Screen!" to lock central passing lanes, "Turn!" when free, or "Reset!" to recycle through CBs/GK.',
    defaultDrillId: "scanning-vision",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_06.instruction,
  },
  CM: {
    label: "Central Midfielder (CM)",
    bodyShape:
      "Occupy staggered diagonal pockets between opponent midfield lines with an open chest toward both wings so a single cushioned touch unlocks progressive forward lanes.",
    commCue:
      'Call "Pocket!", "Bounce!" for one-touch wall passes, and "Lock in!" to trigger the six-second counter-press.',
    defaultDrillId: "line-breaking-pass",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_08.instruction,
  },
  AM: {
    label: "Attacking Midfielder (AM)",
    bodyShape:
      "Hover in the blind-side half-space between the opponent fullback and CB with knees soft, ready to turn on your back foot or slip a disguised first-time through ball.",
    commCue:
      'Communicate runs with "Through!", "Set!" for third-man layoffs, and "Pin!" to coordinate with your striker.',
    defaultDrillId: "scanning-vision",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_10.instruction,
  },
  WIDE: {
    label: "Winger / Wide Mid (LW/RW)",
    bodyShape:
      "Hold the touchline with open hips toward the ball to isolate your fullback 1v1, or time diagonal blind-side darts into the half-space when the far flank carries the ball.",
    commCue:
      'Call "Switch!" across the box on weak-side overloads and "Cutback!" when driving toward the byline.',
    defaultDrillId: "1v1-dribbling",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_07.instruction,
  },
  ST: {
    label: "Striker (ST)",
    bodyShape:
      "Stand angled between the two centre-backs on the offside shoulder so you can spin into the channel or pin a defender cleanly with a low, wide base on layoffs.",
    commCue:
      'Call "Slide!" for channel balls, "Hold!" to set layoffs, and "Press left/right!" to curve the team press.',
    defaultDrillId: "clinical-finishing",
    relatePrinciple: TACTICAL_ADJUSTMENTS.adj_drop_dm.playerInstructions.ply_09.instruction,
  },
};

function selectDrillForQuery(query: string, group: FaqGroup): DrillDefinition {
  const q = query.toLowerCase();
  if (/\b(head|header|aerial|cross|jump|air|long ball)\b/.test(q)) {
    return getDrillById("aerial-duels") || findBestDrill(query);
  }
  if (/\b(shoot|shot|finish|goal|volley|1v1 keeper|box|score)\b/.test(q)) {
    return getDrillById("clinical-finishing") || findBestDrill(query);
  }
  if (/\b(press|trigger|trap|counter-press|gegenpress|chase)\b/.test(q)) {
    return getDrillById("pressing-triggers") || findBestDrill(query);
  }
  if (/\b(1v1|jockey|tackle|defend|mark|track|winger|shield|byline)\b/.test(q)) {
    return getDrillById("1v1-defending") || findBestDrill(query);
  }
  if (/\b(touch|control|cushion|trap|chest|bounce|half-turn|layoff)\b/.test(q)) {
    return getDrillById("first-touch") || findBestDrill(query);
  }
  if (/\b(weak foot|left foot|right foot|both feet)\b/.test(q)) {
    return getDrillById("weak-foot-mastery") || findBestDrill(query);
  }
  if (/\b(scan|vision|look|shoulder|pocket|awareness)\b/.test(q)) {
    return getDrillById("scanning-vision") || findBestDrill(query);
  }
  if (/\b(pass|line-breaking|through|switch|outlet|build-up|buildup)\b/.test(q)) {
    return getDrillById("line-breaking-pass") || findBestDrill(query);
  }
  if (/\b(transition|counter|break|recover|sprint|fast)\b/.test(q)) {
    return getDrillById("transition-speed") || findBestDrill(query);
  }
  if (/\b(dribbl|beat|feint|carry)\b/.test(q)) {
    return getDrillById("1v1-dribbling") || findBestDrill(query);
  }
  return getDrillById(POSITION_PROFILES[group].defaultDrillId) || findBestDrill(query);
}

export async function buildStructuredCoachResponse(
  input: CoachContextInput
): Promise<StructuredCoachAnswer> {
  const query = input.query.trim();
  const group: FaqGroup = input.faqGroup || mapPositionToFaqGroup(input.position || "CM");
  const profile = POSITION_PROFILES[group] || POSITION_PROFILES.CM;
  const langPrefix = resolveLangPrefix(input.language);
  const labels = SECTION_LABELS[langPrefix] || SECTION_LABELS.en;

  // Match against our 10-category Relate tactical knowledge base
  const entries = await loadFilledTopicEntries(input.language);
  const index = buildTopicSearchIndex(entries);
  const matches = searchTopicIndex(index, query, { limit: 2, minScore: 2 });
  const topMatch = matches[0];

  const drill = selectDrillForQuery(query, group);
  const locDrill = getLocalizedDrill(drill, input.language || "English");

  const immediateCore = topMatch
    ? topMatch.entry.answer
    : `${profile.relatePrinciple} Focus your next action on ${drill.microCues[0].toLowerCase()} and ${drill.microCues[1].toLowerCase()}.`;

  const immediateAction = `${labels.immediate}\n${immediateCore}`;
  const bodyShape = `${labels.bodyShape}\n${profile.bodyShape}`;
  const communicationCue = `${labels.communication}\n${profile.commCue}`;
  const recommendedDrill = `${labels.drill}\n${locDrill.title} (${drill.duration} min — ${locDrill.benefitBadge}): ${locDrill.setup} Cues: ${locDrill.microCues.join(" • ")}.`;

  const headline = `${profile.label}: ${topMatch ? topMatch.entry.question : locDrill.title}`;
  const fullResponse = [
    immediateAction,
    bodyShape,
    communicationCue,
    recommendedDrill,
  ].join("\n\n");

  return {
    headline,
    immediateAction,
    bodyShape,
    communicationCue,
    recommendedDrill,
    fullResponse,
    matchedTopicId: topMatch?.topicId,
    matchedDrillId: drill.id,
  };
}
