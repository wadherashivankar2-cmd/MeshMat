import type { PartialFaqLocaleMap } from "../../types";
import { SHARED_DE_OVERRIDES } from "./shared";

export const overrides: PartialFaqLocaleMap = {
  ...SHARED_DE_OVERRIDES,
  "wide-hug-touchline": {
    question: "Wann solltest du breit an der Linie bleiben statt einzurücken?",
    answer:
      "Bleibe an der Seitenlinie, wenn das Spiel über die andere Seite aufgebaut wird, um die Viererkette zu dehnen. Rücke ein, wenn dein Außenverteidiger in den frei werdenden Raum hinterläuft. Halte die Kreide bis zur Verlagerung und attackiere dann dein Eins-gegen-Eins.",
  },
  "wide-beat-fullback": {
    question: "Wie bereitest du ein Dribbling am Außenverteidiger vor?",
    answer:
      "Dribbel langsam direkt auf seinen vorderen Fuß zu, damit er sein Gewicht verlagert. Stoße den Ball dann explosiv an seiner schwächeren Seite vorbei. Täusch mit der Schulter nach innen und lege den Ball außen Richtung Grundlinie vorbei.",
  },
  "wide-far-post-run": {
    question: "Wohin solltest du laufen, wenn vom anderen Flügel geflankt wird?",
    answer:
      "Attackiere den langen Pfosten außerhalb der Schulter des entfernten Innenverteidigers, sobald die Flanke den Fuß verlässt. Verteidiger schauen meist auf den Ball und verlieren äußere Läufer aus dem Blick. Time deinen Diagonallauf auf eine tiefe Flanke an die lange Ecke.",
  },
  "wide-cutback-choice": {
    question: "Wann solltest du einen flachen Rückpass statt einer hohen Flanke spielen?",
    answer:
      "Spiele einen flachen Rückpass, wenn Verteidiger Richtung Tor sprinten und den Elfmeterpunkt frei lassen. Hohe Flanken begünstigen meist große Innenverteidiger im Strafraum. Schaue an der Grundlinie hoch und passe zurück auf einen nachrückenden Mittelfeldspieler.",
  },
  "wide-track-fullback": {
    question: "Wie weit zurück solltest du einem hinterlaufenden Außenverteidiger folgen?",
    answer:
      "Verfolge seinen Lauf bis in dein eigenes Abwehrdrittel, sobald dein Außenverteidiger einrückt. Ihn frei zu lassen erzeugt eine leichte Zwei-gegen-Eins-Überzahl außen. Sprinte neben seinem Hinterlaufen mit, bis du ihn übergeben oder die Flanke blocken kannst.",
  },
  "wide-role-to-am": {
    question: "Was ändert sich, wenn du als offensiver Mittelfeldspieler nach innen ziehst?",
    answer:
      "Du erhältst mehr Pässe zwischen den Linien mit Verteidigern auf allen Seiten. Scanne früher vor der Ballannahme und kombiniere schnell mit deinem Stürmer. Überlasse die Seitenlinie deinem hinterlaufenden Außenverteidiger und drehe in der zentralen Tasche auf.",
  },
  "wide-role-to-fb": {
    question: "Wie passt du dich an, wenn du in eine Schienenspieler-Rolle zurückgezogen wirst?",
    answer:
      "Starte in einer Fünferkette tiefer in der Defensive und decke die gesamte Außenbahn selbst ab. Du schaltest dich weiter in Angriffe ein, musst aber nach Ballverlust sofort umschalten. Rücke auf Höhe deiner Innenverteidiger ein, sobald der Ball auf der anderen Seite ist.",
  },
};
