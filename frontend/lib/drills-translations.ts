import type { DrillDefinition } from "./drills-catalog";

export interface DrillTranslation {
  title: string;
  category: string;
  benefitBadge: string;
  microCues: [string, string, string];
  intensity: string;
  setup: string;
  description: string;
  phaseNames: [string, string, string];
}

const CATEGORY_DE: Record<string, string> = {
  Technical: "Technik",
  Tactical: "Taktik",
  Physical: "Physis",
  Vision: "Übersicht",
  Defending: "Verteidigung",
  Finishing: "Abschluss",
};

const DRILLS_DE: Record<string, DrillTranslation> = {
  "first-touch": {
    title: "Erster Kontakt & Ballkontrolle",
    category: "Technik",
    benefitBadge: "+18% Pressing-Befreiung",
    microCues: [
      "Mit weichem Sprunggelenk abfedern",
      "Ersten Kontakt in den freien Raum lenken",
      "Vor Ballankunft über die Schulter scannen",
    ],
    intensity: "Hoch • Spielintensität",
    setup: "12x12m Rondo-Feld mit 4 Ausbruchstoren und schnellem Zuspieler.",
    description: "Trainiert die Orientierung beim ersten Kontakt weg vom Deckungsschatten in progressive Passspuren.",
    phaseNames: [
      "Zuspiel vom Server",
      "Abgefederter Richtungs-Kontakt",
      "Antritt durchs Tor & Weiterleitung",
    ],
  },
  "scanning-vision": {
    title: "Scannen & Übersicht (Halbstellung)",
    category: "Übersicht",
    benefitBadge: "+24% Scan-Frequenz",
    microCues: [
      "Gegenüberliegende Schulter früh vorscannen",
      "Offen mit dem hinteren Fuß annehmen",
      "Startenden Läufer mit Tempo erkennen",
    ],
    intensity: "Mittel-Hoch • Fokus Übersicht",
    setup: "Zentrale Raute mit 3 visuellen Orientierungstoren und tiefem Läufer auf der ballfernen Seite.",
    description: "Entwickelt 360-Grad-Umfeldwahrnehmung und eine offene Körperstellung bei der Ballannahme.",
    phaseNames: [
      "Schulterblick vor Annahme",
      "Halbstellung auf hinterem Fuß",
      "Steiler Schnittstellenpass",
    ],
  },
  "line-breaking-pass": {
    title: "Linienbrechendes Passspiel",
    category: "Technik",
    benefitBadge: "+22% Progressive Pässe",
    microCues: [
      "Körperstellung zur Täuschung nutzen",
      "Festen flachen Pass durch die Lücke drücken",
      "Anschlussaktion im dritten Mann suchen",
    ],
    intensity: "Spieltempo",
    setup: "Zwei gegenüberstehende Dummys bilden einen 4m breiten zentralen Korridor.",
    description: "Perfektioniert Täuschung und scharfe Schnittstellenpässe durch kompakte Mittelfeldlinien.",
    phaseNames: [
      "Körperstellung zur Täuschung",
      "Durchstecken durch zentrale Lücke",
      "Ablage auf den dritten Mann",
    ],
  },
  "weak-foot-mastery": {
    title: "Beherrschung des schwachen Fußes",
    category: "Technik",
    benefitBadge: "+30% Präzision schwacher Fuß",
    microCues: [
      "Seitlich auf den schwachen Fuß verlagern",
      "Standbein fest neben dem Ball setzen",
      "Sauberen Spann- oder Innenseit-Stoß ausführen",
    ],
    intensity: "Hohe Wiederholungsqualität",
    setup: "Wechselnde Rebounder-Bretter mit Pflichtabschluss durch den nicht-dominanten Fuß.",
    description: "Baut einseitige Spielgewohnheiten ab und nimmt Verteidigern vorhersehbare Pressingwinkel.",
    phaseNames: [
      "Seitliche Verlagerung",
      "Stabiler Standfuß",
      "Präziser Stoß mit schwachem Fuß",
    ],
  },
  "press-resistance": {
    title: "Pressingresistenz & Abschirmen",
    category: "Taktik",
    benefitBadge: "+27% Ballbehauptung",
    microCues: [
      "Schwerpunkt tief halten und Druck aufnehmen",
      "Armbarriere setzen und um den Gegner drehen",
      "In den frei werdenden Kanal ausbrechen",
    ],
    intensity: "Hoher Kontakt",
    setup: "Enges 8x8m Quadrat mit aggressivem Rücken-Verteidiger und Ausbruchs-Pivots.",
    description: "Sichert Ballbesitz unter engem Zweikampfdruck und löst Drehungen in freie Räume aus.",
    phaseNames: [
      "Hüfte absenken & Kontakt aufnehmen",
      "Armbarriere & Körperdrehung",
      "Ausbruch zum offenen Tor",
    ],
  },
  acceleration: {
    title: "Explosiver Antritt & Sprint",
    category: "Physis",
    benefitBadge: "+19% Erster-Schritt-Antritt",
    microCues: [
      "Knie kraftvoll nach vorn treiben",
      "Explosiv über den Vorfuß abdrücken",
      "Schwerpunkt beim Abbremsen absenken",
    ],
    intensity: "Maximale Sprintkraft",
    setup: "10-Meter-Reaktionssprinttore mit visuellem Flaggen- oder Tonsignal.",
    description: "Maximiert die Startbeschleunigung auf 3-7 Metern für zweite Bälle und Laufduelle.",
    phaseNames: [
      "Tiefe athletische Vorspannung",
      "Dreifach-Streckung beim Abdruck",
      "Freien Ball vor dem Gegner sichern",
    ],
  },
  "dribbling-1v1": {
    title: "1-gegen-1 Dribbling & Finten",
    category: "Technik",
    benefitBadge: "+35% Dribbling-Quote",
    microCues: [
      "Gewicht verlagern und Schulter fallen lassen",
      "Diagonal am eingefrorenen Verteidiger vorbeiziehen",
      "Eng vor den Laufweg des Verfolgers schneiden",
    ],
    intensity: "Zweikampf-Intensität",
    setup: "15x10m Außenbahn-Duellkorridor mit Rücklauf-Begrenzung.",
    description: "Isoliert Verteidiger auf der Außenbahn und nutzt Körpertäuschungen zum Aufbrechen der Kette.",
    phaseNames: [
      "Direktes Andribbeln mit Tempo",
      "Übersteiger & Schultertäuschung",
      "Explosiver Diagonal-Durchbruch",
    ],
  },
  finishing: {
    title: "Klinischer Abschluss & Ruhe",
    category: "Abschluss",
    benefitBadge: "+28% Chancenverwertung",
    microCues: [
      "Von der Schulter des Innenverteidigers lösen",
      "Bogenlauf im toten Winkel ansetzen",
      "Sauber mit Innenseite ins Eck platzieren",
    ],
    intensity: "Hohe Präzision",
    setup: "Strafraum-Halbkreis mit Rückpass-Zuspiel und aktivem Torwart-Duell.",
    description: "Verwandelt Großchancen durch Ruhe, Platzierung und direkte Abschlüsse.",
    phaseNames: [
      "Lösen von der Verteidiger-Schulter",
      "Lauf in den toten Winkel",
      "Platzierter Innenseit-Abschluss",
    ],
  },
  crossing: {
    title: "Flanken & Letztes Drittel",
    category: "Technik",
    benefitBadge: "+25% Flankenpräzision",
    microCues: [
      "Vor der Flanke kurz aufschauen",
      "Scharf zwischen Torwart und Fünfer schlagen",
      "Kurzen und langen Pfosten gestaffelt besetzen",
    ],
    intensity: "Taktische Ausführung",
    setup: "Flügel-Hinterlaufkanal mit 2 einlaufenden Spitzen und Zielen am kurzen/langen Pfosten.",
    description: "Schlägt gefährliche, scharfe Flanken in den Korridor zwischen Fünfmeterraum und Torwart.",
    phaseNames: [
      "Hinterlauf in die Flankenzone",
      "Angeschnittene Flanke",
      "Kopfball im Zielkorridor",
    ],
  },
  "defending-1v1": {
    title: "1-gegen-1 Verteidigen & Stellen",
    category: "Verteidigung",
    benefitBadge: "+31% Zweikampfquote",
    microCues: [
      "Schnell schließen & rechtzeitig abbremsen",
      "Seitlich stellen & nach außen lenken",
      "Mit dem vorderen Fuß sauber stechen",
    ],
    intensity: "Duell-Agilität",
    setup: "1v1-Verteidigungskanal mit Seitenlinien-Führung und Kontertor.",
    description: "Steuert die Richtung des Angreifers, kontrolliert den Abstand und erobert Bälle ohne Foul.",
    phaseNames: [
      "Schnelles Schließen & Abbremsen",
      "Seitliches Stellen & Lenken",
      "Sauberer Ballgewinn vorn",
    ],
  },
  "counter-pressing": {
    title: "6-Sekunden-Gegenpressing",
    category: "Taktik",
    benefitBadge: "+33% Gegenpressing-Ballgewinne",
    microCues: [
      "Sofort bei Ballverlust nach vorn jagen",
      "Passwege im Dreieck zustellen",
      "Nach Ballgewinn sofort vertikal umschalten",
    ],
    intensity: "Maximale Wiederholung",
    setup: "4v4+3 Umschalt-Rondo mit sofortigem Pfiff bei Ballverlust.",
    description: "Setzt unmittelbares vertikales Gegenpressing nach Ballverlust in der 6-Sekunden-Regel um.",
    phaseNames: [
      "Reaktion auf Ballverlust",
      "Dreiecks-Falle zuziehen",
      "Ballgewinn & Vertikalkonter",
    ],
  },
  "stamina-recovery": {
    title: "Ausdauer & Schnelle Rückeroberung",
    category: "Physis",
    benefitBadge: "+26% Hochgeschwindigkeits-Distanz",
    microCues: [
      "Direkten Rücksprint-Weg zum Tor wählen",
      "Kompaktheit in der Kette wiederherstellen",
      "Atemrhythmus in kurzen Pausen regulieren",
    ],
    intensity: "Spitzenausdauer",
    setup: "Box-to-Box-Intervallläufe mit sofortiger taktischer Grundordnungs-Korrektur.",
    description: "Hält hohe Sprintintensität bis über die 85. Minute hinaus ohne taktischen Zerfall.",
    phaseNames: [
      "Hochintensiver Rücksprint",
      "Defensives Umschalt-Mitlaufen",
      "Kompakte Ordnung & Erholung",
    ],
  },
};

export function isGermanLocale(language?: string | null): boolean {
  if (!language) return false;
  const l = language.trim().toLowerCase();
  return l === "de" || l.includes("deutsch") || l.includes("german");
}

export function getLocalizedDrillCategory(category: string, language?: string | null): string {
  if (isGermanLocale(language)) {
    return CATEGORY_DE[category] || category;
  }
  return category;
}

export function getLocalizedDrill(drill: DrillDefinition, language?: string | null): DrillDefinition {
  if (!isGermanLocale(language)) return drill;
  const tr = DRILLS_DE[drill.id];
  if (!tr) return drill;
  return {
    ...drill,
    title: tr.title,
    category: drill.category,
    benefitBadge: tr.benefitBadge,
    microCues: tr.microCues,
    intensity: tr.intensity,
    setup: tr.setup,
    description: tr.description,
    steps: [
      { ...drill.steps[0], phaseName: tr.phaseNames[0] },
      { ...drill.steps[1], phaseName: tr.phaseNames[1] },
      { ...drill.steps[2], phaseName: tr.phaseNames[2] },
    ],
  };
}
