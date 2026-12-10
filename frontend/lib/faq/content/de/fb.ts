import type { PartialFaqLocaleMap } from "../../types";
import { SHARED_DE_OVERRIDES } from "./shared";

export const overrides: PartialFaqLocaleMap = {
  ...SHARED_DE_OVERRIDES,
  "fb-overlap-timing": {
    question: "Wann solltest du hinterlaufen statt abzusichern?",
    answer:
      "Hinterlaufe, wenn dein Flügelspieler nach innen zieht und den gegnerischen Außenverteidiger mitzieht. So öffnest du die Außenbahn, ohne deinen Mitspieler einzuengen. Sprinte außen vorbei, sobald dein Flügelspieler am Strafraum auf seinen starken Fuß zieht.",
  },
  "fb-defend-back-post": {
    question: "Wo solltest du stehen, wenn eine Flanke von der anderen Seite kommt?",
    answer:
      "Rücke innen bis zum Rand des Fünfmeterraums auf Höhe deiner Innenverteidiger ein. So siehst du sowohl den Ball als auch einlaufende Gegner. Lass dich an den langen Pfosten fallen, um diagonale Flanken zu klären.",
  },
  "fb-receive-on-touchline": {
    question: "Wie öffnest du deinen Körper bei der Ballannahme an der Seitenlinie?",
    answer:
      "Scanne früh über die Schulter und lass den Ball auf deinen entfernteren Fuß durchrollen. Eine offene Stellung zeigt dir sowohl den Flügelspieler vorn als auch den Mittelfeldspieler innen. Nimm den Pass vom Innenverteidiger mit dem vorderen Fuß an, um sofort nach vorn zu spielen.",
  },
  "fb-show-winger-outside": {
    question: "Wann leitest du einen schnellen Flügelspieler nach außen statt nach innen?",
    answer:
      "Leite einen schnellen Flügelspieler meist zur Seitenlinie, wenn du Absicherung im Rücken hast. Zeige ihm nur dann den Weg nach innen, wenn dein Sechser das Zentrum blockiert. Richte deine Hüfte nahe der Eckfahne zur Linie aus, um ihn festzusetzen.",
  },
  "fb-recover-after-loss": {
    question: "Auf welcher Linie solltest du nach Ballverlust zurücksprinten?",
    answer:
      "Sprinte direkt Richtung eigenes Tor statt hinter dem Ballführer herzulaufen. Ein direkter Rückweg bringt dich rechtzeitig auf die Torseite, bevor der Pass ankommt. Sprinte durch den Halbraum zurück, um einen Diagonalpass in den Strafraum zu blocken.",
  },
  "fb-role-to-cb": {
    question: "Wie passt du dich an, wenn du im Aufbau als dritter Innenverteidiger einrückst?",
    answer:
      "Bleib im Aufbau enger neben deinen Innenverteidigern und vermeide frühes Hinterlaufen. Deine Hauptaufgabe ist das Stoppen von Kontern durch die Mitte und saubere Spielverlagerung. Halte den Halbraum, während der gegenüberliegende Außenverteidiger hoch schiebt.",
  },
  "fb-role-to-wide": {
    question: "Was ändert sich, wenn du als Schienenspieler oder Flügelspieler höher rückst?",
    answer:
      "Du startest höher an der Seitenlinie, um im Angriff Breite zu geben. Mit drei Verteidigern hinter dir kannst du bis an den langen Pfosten durchlaufen. Erscheine an der langen Ecke, wenn der Angriff über den anderen Flügel läuft.",
  },
};
