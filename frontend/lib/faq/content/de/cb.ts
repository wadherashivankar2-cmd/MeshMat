import type { PartialFaqLocaleMap } from "../../types";
import { SHARED_DE_OVERRIDES } from "./shared";

export const overrides: PartialFaqLocaleMap = {
  ...SHARED_DE_OVERRIDES,
  "cb-body-shape-wide": {
    question: "Wie solltest du deinen Körper gegen einen Stürmer ausrichten?",
    answer:
      "Steh seitlich, damit du sowohl den Ball als auch den Stürmer siehst. Richte deinen vorderen Fuß zur Seitenlinie aus, um das Spiel vom Tor wegzulenken. Will ein Angreifer nach innen ziehen, leite ihn konsequent nach außen.",
  },
  "cb-step-or-drop": {
    question: "Wann solltest du herausrücken statt dich fallen zu lassen?",
    answer:
      "Rücke auf den Ball zu, wenn der Passgeber nach unten schaut oder einen unsauberen Kontakt hat. Lass dich fallen, wenn er Zeit und Raum hat. Hat ein Mittelfeldspieler Zeit zum langen Ball, sprinte früh zurück, um den Raum hinter dir zu sichern.",
  },
  "cb-split-under-press": {
    question: "Wo solltest du stehen, wenn dein Torwart den Ball hat?",
    answer:
      "Fächere breit bis an die Ecken des Strafraums auf. Halte die Hüfte offen zum Mittelfeld, um das Feld zu überblicken. Läuft ein Stürmer deinen Torwart an, lass dich leicht tiefer fallen für einen sicheren Kurzpass.",
  },
  "cb-cover-partner": {
    question: "Wie sicherst du deinen Innenverteidiger-Partner in Zweikämpfen ab?",
    answer:
      "Springt niemals beide auf denselben Ball. Wenn dein Partner herausrückt, sichere fünf Meter diagonal hinter ihm ab. Gewinnt ein Stürmer eine Kopfballverlängerung, kannst du den freien Ball sofort aufnehmen.",
  },
  "cb-break-first-line": {
    question: "Wie überspielst du die erste Pressinglinie mit einem Pass?",
    answer:
      "Dribbel ein paar Schritte an, um einen Gegenspieler aus seiner Passlinie zu locken. Warte, bis ein Stürmer auf dich zuläuft, und spiele dann einen festen Pass in den Fuß deines Mittelfeldspielers. Zwei ruhige Schritte nach vorn öffnen oft eine klare zentrale Passspur.",
  },
  "cb-role-to-fb": {
    question: "Wie passt du dein Spiel an, wenn du als Außenverteidiger spielst?",
    answer:
      "Nutze die Seitenlinie als zusätzlichen Verteidiger. Schiebe höher vor, wenn der Ball auf dem gegenüberliegenden Flügel ist. Du führst mehr Eins-gegen-Eins-Duelle auf engem Raum; bleib erst innen an der Schulter des Flügelspielers und schließe die Distanz, während der Ball rollt.",
  },
  "cb-role-to-dm": {
    question: "Was ändert sich, wenn du ins defensive Mittelfeld vorrückst?",
    answer:
      "Gefahr kommt jetzt auch von hinten, daher musst du vor dem Ballkontakt ständig scannen. Spiele schnellere Ein- oder Zweikontaktpässe, um den Ball zirkulieren zu lassen. Prüfe beide Schultern, bevor du den Ball von den Innenverteidigern forderst.",
  },
};
