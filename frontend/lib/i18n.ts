/**
 * MeshMat Multilingual Localization Engine
 *
 * Dynamically loads locale packs from ./locales on demand,
 * keeping English as the canonical zero-bloat synchronous fallback.
 */

import { getLocaleDictionary, loadLocaleDictionary, TranslationKey } from "./locales";

export type SupportedLanguage = string;

export interface TranslationDictionary {
  navHome?: string;
  navSquad: string;
  navStruggles: string;
  navImprove: string;
  navTraining: string;
  navSimulate: string;
  navLeave: string;
  navSettings?: string;

  titleHome?: string;
  titleSquad?: string;
  titleSimulate?: string;
  titleTraining?: string;
  titleImprove?: string;

  tabSchedule?: string;
  tabToday?: string;
  tabUpcoming?: string;
  tabCompleted?: string;

  btnSimulatePlay?: string;
  btnMarkComplete?: string;
  btnSaveSession?: string;
  btnLogWeakness?: string;
  btnAddToPlan?: string;
  btnDone?: string;

  heroBadge: string;
  heroTitle1: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  countryDropdownLabel: string;
  languageDropdownLabel: string;
  launchDemoBtn: string;
  seeDemoProblemBtn: string;
  createTeamBtn: string;
  joinWithCodeBtn: string;

  squadTitle: string;
  squadSubtitle: string;
  formation: string;
  captain: string;
  viceCaptain: string;
  startingXI: string;
  bench: string;
  saveFormation: string;
  addPlayer: string;
  significantFactor: string;

  simulateTitle: string;
  tacticalAdvisor: string;
  selectManager: string;
  playstyle: string;
  opponentShape: string;
  runSimulation: string;
  passProbability: string;
  dailyQueriesRemaining: string;
  askCoachPrompt: string;
  askCoachBtn: string;
  resetPitch: string;
  stepForward: string;
  stepBack: string;

  drillsTitle: string;
  actionBoard: string;
  tacticalPrinciples: string;
}

export type MergedDictionary = TranslationDictionary &
  Record<TranslationKey, string> &
  Record<string, string> &
  ((key: TranslationKey | string) => string);

function buildMergedDictionary(localeDict: Record<TranslationKey, string>): MergedDictionary {
  const legacyMapped: TranslationDictionary = {
    navHome: localeDict["nav.home"],
    navSquad: localeDict["nav.squad"],
    navStruggles: "Struggles",
    navImprove: localeDict["nav.improve"],
    navTraining: localeDict["nav.training"],
    navSimulate: localeDict["nav.simulate"],
    navLeave: localeDict["nav.leave"],
    navSettings: localeDict["nav.settings"],

    titleHome: localeDict["title.home"],
    titleSquad: localeDict["title.squad"],
    titleSimulate: localeDict["title.simulate"],
    titleTraining: localeDict["title.training"],
    titleImprove: localeDict["title.improve"],

    tabSchedule: localeDict["training.tabSchedule"],
    tabToday: localeDict["training.tabToday"],
    tabUpcoming: localeDict["training.tabUpcoming"],
    tabCompleted: localeDict["training.tabCompleted"],

    btnSimulatePlay: localeDict["squad.simulatePlay"],
    btnMarkComplete: localeDict["training.markComplete"],
    btnSaveSession: localeDict["training.saveSession"],
    btnLogWeakness: localeDict["improve.logWeakness"],
    btnAddToPlan: localeDict["improve.addToPlan"],
    btnDone: localeDict["btn.done"],

    heroBadge: "Tactical Intelligence",
    heroTitle1: "Football tactics,",
    heroTitleHighlight: "simplified.",
    heroSubtitle: localeDict["home.heroSubtitle"],
    countryDropdownLabel: localeDict["nav.selectCountry"],
    languageDropdownLabel: localeDict["nav.selectLanguage"],
    launchDemoBtn: localeDict["home.launchDemo"],
    seeDemoProblemBtn: "See Demo Problem",
    createTeamBtn: localeDict["home.createTeam"],
    joinWithCodeBtn: localeDict["home.joinWithCode"],

    squadTitle: localeDict["squad.title"],
    squadSubtitle: localeDict["squad.subtitle"],
    formation: localeDict["squad.formation"],
    captain: localeDict["squad.captain"],
    viceCaptain: localeDict["squad.viceCaptain"],
    startingXI: localeDict["squad.startingXI"],
    bench: localeDict["squad.bench"],
    saveFormation: localeDict["squad.saveFormation"],
    addPlayer: localeDict["squad.addPlayer"],
    significantFactor: localeDict["squad.significantFactor"],

    simulateTitle: localeDict["simulate.title"],
    tacticalAdvisor: localeDict["simulate.tacticalAdvisor"],
    selectManager: localeDict["simulate.selectManager"],
    playstyle: localeDict["simulate.playstyle"],
    opponentShape: localeDict["simulate.opponentShape"],
    runSimulation: localeDict["simulate.runSimulation"],
    passProbability: localeDict["simulate.passProbability"],
    dailyQueriesRemaining: localeDict["simulate.dailyQueriesRemaining"],
    askCoachPrompt: localeDict["simulate.askCoachPrompt"],
    askCoachBtn: localeDict["simulate.askCoachBtn"],
    resetPitch: localeDict["simulate.reset"],
    stepForward: "Next Step",
    stepBack: "Prev Step",

    drillsTitle: localeDict["title.training"],
    actionBoard: "Action Board",
    tacticalPrinciples: "Tactical Principles",
  };

  const mergedObj: Record<string, any> = {
    ...legacyMapped,
    ...localeDict,
  };

  const translateFn = (key: string): string => {
    return mergedObj[key] || key;
  };

  return Object.assign(translateFn, mergedObj) as unknown as MergedDictionary;
}

export function getTranslations(languageName?: string | null): MergedDictionary {
  return buildMergedDictionary(getLocaleDictionary(languageName));
}

export async function loadTranslations(languageName?: string | null): Promise<MergedDictionary> {
  const dict = await loadLocaleDictionary(languageName);
  return buildMergedDictionary(dict);
}
