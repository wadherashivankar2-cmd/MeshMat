import type { PartialFaqLocaleMap } from "../../types";
import { SHARED_DE_OVERRIDES } from "./shared";

export const overrides: PartialFaqLocaleMap = {
  ...SHARED_DE_OVERRIDES,
  "cm-find-pockets": {
    question: "Wo solltest du stehen, um zwischen Mittelfeld und Abwehr anzunehmen?",
    answer:
      "Bewege dich in der Lücke zwischen zwei gegnerischen Mittelfeldspielern, wo keiner herausrücken will. Steh nicht direkt hinter einem Verteidiger, wo dein Passgeber dich nicht sieht. Gleite in den Halbraum hinter die Mittelfeldlinie, sobald dein Außenverteidiger nach innen schaut.",
  },
  "cm-arrive-in-box": {
    question: "Wann solltest du einen späten Lauf in den Strafraum starten?",
    answer:
      "Starte deinen Sprint, wenn dein Flügel- oder Außenverteidiger außen zur Flanke ansetzt. Ein Takt hinter dem Stürmer lässt die Verteidiger dich oft übersehen. Warte am Strafraumhalbkreis, bis der Ball Richtung Elfmeterpunkt zurückgelegt wird.",
  },
  "cm-support-angles": {
    question: "Wie weit solltest du vom Mitspieler am Ball entfernt bleiben?",
    answer:
      "Bleib etwa zehn bis fünfzehn Meter entfernt, damit der Pass kurz und sicher bleibt. Zu nahes Stehen zieht deinen Gegenspieler in denselben Raum. Biete einen klaren Diagonalwinkel, wenn dein Sechser am Mittelkreis unter Druck gerät.",
  },
  "cm-press-trigger": {
    question: "Welcher Pass ist das Signal zum Herausrücken und Pressen?",
    answer:
      "Springe bei einem langsamen Rückpass, einem hoppelnden Ball oder einem Pass an die Seitenlinie vor. Diese Momente schränken Sichtfeld und Optionen des Empfängers ein. Sprinte den gegnerischen Außenverteidiger an, sobald sein Innenverteidiger quer nach außen spielt.",
  },
  "cm-one-two-tempo": {
    question: "Wann solltest du direkt mit einem Kontakt spielen statt zu dribbeln?",
    answer:
      "Spiele mit einem Kontakt, wenn ein Verteidiger schnell schließt und ein Mitspieler bereits frei ist. Dribbel nur nach vorn, wenn offenes Gras dich einlädt, einen Gegenspieler zu binden. Prall einen Direktpass auf deinen Flügelspieler ab, bevor zwei Mittelfeldspieler dich einkreisen.",
  },
  "cm-role-to-dm": {
    question: "Wie passt du dich an, wenn du tiefer als Absicherung spielen sollst?",
    answer:
      "Priorisiere Balance hinter dem Ball statt später Läufe in den Strafraum. Bleib mit deinen Innenverteidigern verbunden, damit Konter nicht durch die Mitte schneiden. Halte den Mittelkreis, um den Ball zu verlagern, während deine anderen Mittelfeldspieler aufrücken.",
  },
  "cm-role-to-am": {
    question: "Was ändert sich, wenn du höher als offensiver Mittelfeldspieler agierst?",
    answer:
      "Du verbringst mehr Zeit zwischen gegnerischem Mittelfeld und Viererkette und suchst das Aufdrehen. Fokussiere dich auf finale Pässe, Kombinationen am Strafraum und das Pressing auf den tiefen Spielmacher. Drifte hinter den gegnerischen Sechser, während dein Stürmer die Innenverteidiger bindet.",
  },
};
