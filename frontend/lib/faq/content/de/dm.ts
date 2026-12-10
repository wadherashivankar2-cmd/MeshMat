import type { PartialFaqLocaleMap } from "../../types";
import { SHARED_DE_OVERRIDES } from "./shared";

export const overrides: PartialFaqLocaleMap = {
  ...SHARED_DE_OVERRIDES,
  "dm-escape-cover-shadow": {
    question: "Wie löst du dich, wenn ein Stürmer deinen Passweg zustellt?",
    answer:
      "Bewege dich zwei bis drei Meter seitlich aus dem Deckungsschatten des Stürmers, statt stehen zu bleiben. Kleine Seitwärtsschritte schaffen einen klaren Passwinkel für deinen Innenverteidiger. Driftet kurz aus der Schulterlinie des pressenden Stürmers, damit dein Verteidiger dich anspielen kann.",
  },
  "dm-screen-center-backs": {
    question: "Wie blockierst du Pässe auf den gegnerischen Stürmer?",
    answer:
      "Halte die zentrale Spur vor deinen Innenverteidigern und beobachte die Hüfte des Passgebers. Zu weites Herausrücken öffnet Raum hinter dir. Verschiebe zwei Schritte seitlich, sobald ein Mittelfeldspieler zum Vorwärtspass ansetzt.",
  },
  "dm-switch-play": {
    question: "Wann solltest du das Spiel auf die ruhige Seite verlagern?",
    answer:
      "Verlagere, wenn der Gegner die Ballseite überlädt und dein gegenüberliegender Außenverteidiger frei steht. Schnelles Verlagern zwingt das gegnerische Mittelfeld zum Verschieben. Lege dir den Ball mit einem Kontakt vor und spiele einen Flugball auf deinen freien Flügelspieler.",
  },
  "dm-counter-press-delay": {
    question: "Solltest du nach Ballverlust sofort jagen oder verzögern?",
    answer:
      "Presse sofort, wenn du innerhalb von zwei Schritten bist und den Ball sauber gewinnen kannst. Sonst lass dich einige Meter fallen, um den Konter zu verlangsamen, bis Mitspieler zurück sind. Stelle den Ballführer vor dem Strafraum, statt blind hineinzurutschen.",
  },
  "dm-half-turn-receive": {
    question: "Wie drehst du unter engem Druck im Mittelfeld sauber auf?",
    answer:
      "Scanne über beide Schultern, bevor der Ball ankommt, damit du weißt, wo Gegner stehen. Nimm den Ball in halboffener Stellung mit dem hinteren Fuß an, um ihn abzuschirmen. Lass den Pass quer vor dem Körper rollen und beschleunige in den freien Raum.",
  },
  "dm-role-to-cb": {
    question: "Wann solltest du im Aufbau zwischen die Innenverteidiger abkippen?",
    answer:
      "Kippe ab, wenn zwei gegnerische Stürmer eure Abwehrkette gleichmäßig anlaufen. Das Auffächern schafft ein Drei-gegen-Zwei im Aufbau. Sinke zwischen die Innenverteidiger, damit eure Außenverteidiger höher an die Seitenlinien schieben können.",
  },
  "dm-role-to-cm": {
    question: "Was ändert sich, wenn du als Box-to-Box-Spieler weiter vorn agierst?",
    answer:
      "Du schaltest dich höher in Angriffe ein und presst näher am gegnerischen Mittelfeld. Da ein Mitspieler hinter dir absichert, kannst du den Stürmer öfter unterstützen. Folge zum Beispiel einem Flügelangriff bis an die Strafraumkante für einen Rückpass.",
  },
};
