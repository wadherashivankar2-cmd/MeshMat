"use client";

import React, { createContext, useContext, useState, useLayoutEffect, useEffect, useCallback } from "react";
import { getTranslations, loadTranslations, MergedDictionary } from "./i18n";
import { DEFAULT_LANGUAGE, getStoredLanguage, setStoredLanguage, findLanguage } from "./languages";
import {
  readV2Store,
  writeV2Store,
  setStoredArmbands,
  setStoredTacticalSensitivity,
  setStoredRegion,
  setStoredTheme,
} from "./v2-store";
import { normalizeMatchFormat, type MatchFormat } from "./formats";

export interface ActiveManagerPlay {
  manager: string;
  instruction: string;
  playstyle: string;
  timestamp: number;
}

export interface TrainingLogEntry {
  id: string;
  title: string;
  date: string;
  time: string;
  focus: string;
  status: "upcoming" | "today" | "completed";
  attendees?: string[];
  totalSquad?: number;
  completedAt?: string;
}

export interface SimulatorRunSettings {
  scenarioMode: string;
  playstyle: string;
  opponentShape: string;
  passTypeMode: string;
  selectedManager: string;
  speed: 1 | 2;
  lastRunTimestamp?: number;
}

export interface UnifiedStoreData {
  version: number;
  language: string;
  region: string;
  theme?: "dark" | "light" | "vibrant";
  tacticalSensitivity?: number;
  captainId?: string | null;
  viceCaptainId?: string | null;
  activeTeamId: string;
  formation: string;
  activeManagerPlay?: ActiveManagerPlay | null;
  customEntries: Record<string, any>;
  squadLayout: {
    formationId: string;
    slotAssignments: any[];
    pitchAssignments: Record<string, string>;
  };
  simulatorSettings: SimulatorRunSettings;
  trainingLogs: TrainingLogEntry[];
}

export interface AppStoreState {
  // Localization & Region
  language: string;
  region: string;
  theme: "dark" | "light" | "vibrant";
  setLanguage: (lang: string) => void;
  setRegion: (reg: string) => void;
  setTheme: (theme: "dark" | "light" | "vibrant") => void;
  t: MergedDictionary;

  // Active Team & Session
  activeTeamId: string;
  setActiveTeamId: (id: string) => void;
  matchFormat: MatchFormat;
  setMatchFormat: (fmt: MatchFormat) => void;

  // Tactical Simulation & Manager
  selectedManager: string;
  setSelectedManager: (mgr: string) => void;
  playstyle: string;
  setPlaystyle: (style: string) => void;
  formation: string;
  setFormation: (form: string) => void;

  // Leadership
  captainId: string | null;
  setCaptainId: (id: string | null) => void;
  viceCaptainId: string | null;
  setViceCaptainId: (id: string | null) => void;

  // Tactical Sensitivity
  tacticalSensitivity: number;
  setTacticalSensitivity: (val: number) => void;

  // Persistent Manager Play
  activeManagerPlay: ActiveManagerPlay | null;
  setActiveManagerPlay: (play: ActiveManagerPlay | null) => void;

  // Unified Store Accessors
  simulatorSettings: SimulatorRunSettings;
  setSimulatorSettings: (settings: Partial<SimulatorRunSettings>) => void;
  trainingLogs: TrainingLogEntry[];
  setTrainingLogs: (logs: TrainingLogEntry[]) => void;
  customEntries: Record<string, any>;
  setCustomEntry: (key: string, val: any) => void;
}

const AppStoreContext = createContext<AppStoreState | undefined>(undefined);

// Versioned single storage key for persistence
const UNIFIED_STORE_VERSION = 2;
const UNIFIED_STORE_KEY = "meshmat:v2:store";

const DEFAULT_STORE_DATA: UnifiedStoreData = {
  version: UNIFIED_STORE_VERSION,
  language: "English",
  region: "England",
  theme: "dark",
  tacticalSensitivity: 75,
  captainId: null,
  viceCaptainId: null,
  activeTeamId: "team_demo",
  formation: "4-3-3",
  activeManagerPlay: null,
  customEntries: {},
  squadLayout: {
    formationId: "4-3-3",
    slotAssignments: [],
    pitchAssignments: {},
  },
  simulatorSettings: {
    scenarioMode: "open_play",
    playstyle: "possession",
    opponentShape: "4_4_2_mid_block",
    passTypeMode: "auto",
    selectedManager: "Brian Clough",
    speed: 1,
  },
  trainingLogs: [],
};

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  // Server-rendered defaults
  const [language, setLanguageState] = useState<string>("English");
  const [region, setRegionState] = useState<string>("England");
  const [theme, setThemeState] = useState<"dark" | "light" | "vibrant">("dark");
  const [activeTeamId, setActiveTeamIdState] = useState<string>("team_demo");
  const [matchFormat, setMatchFormatState] = useState<MatchFormat>("11v11");
  const [selectedManager, setSelectedManagerState] = useState<string>("Brian Clough");
  const [playstyle, setPlaystyleState] = useState<string>("possession");
  const [formation, setFormationState] = useState<string>("4-3-3");
  const [captainId, setCaptainIdState] = useState<string | null>(null);
  const [viceCaptainId, setViceCaptainIdState] = useState<string | null>(null);
  const [tacticalSensitivity, setTacticalSensitivityState] = useState<number>(75);
  const [activeManagerPlay, setActiveManagerPlayState] = useState<ActiveManagerPlay | null>(null);

  const [simulatorSettings, setSimulatorSettingsState] = useState<SimulatorRunSettings>(
    DEFAULT_STORE_DATA.simulatorSettings
  );
  const [trainingLogs, setTrainingLogsState] = useState<TrainingLogEntry[]>([]);
  const [customEntries, setCustomEntriesState] = useState<Record<string, any>>({});

  // Hydration guard: render server default first, apply saved state in useLayoutEffect
  useLayoutEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const v2 = readV2Store();
      if (v2) {
        if (v2.language) setLanguageState(v2.language);
        if (v2.region) setRegionState(v2.region);
        if (v2.theme) setThemeState(v2.theme);
        if (typeof v2.tacticalSensitivity === "number") setTacticalSensitivityState(v2.tacticalSensitivity);
        if (v2.captainId !== undefined) setCaptainIdState(v2.captainId);
        if (v2.viceCaptainId !== undefined) setViceCaptainIdState(v2.viceCaptainId);
        if (v2.activeTeamId) setActiveTeamIdState(v2.activeTeamId);
        if (v2.matchFormat || v2.squad?.format) {
          setMatchFormatState(normalizeMatchFormat(v2.squad?.format || v2.matchFormat));
        }
        if (v2.activeManagerPlay) setActiveManagerPlayState(v2.activeManagerPlay);
        if (v2.squad?.formationId) setFormationState(v2.squad.formationId);

        if (v2.simulate) {
          setSimulatorSettingsState((prev) => ({
            ...prev,
            ...(v2.simulate?.playstyle ? { playstyle: v2.simulate.playstyle } : {}),
            ...(v2.simulate?.selectedManager ? { selectedManager: v2.simulate.selectedManager } : {}),
            ...(v2.simulate?.scenarioMode ? { scenarioMode: v2.simulate.scenarioMode } : {}),
            ...(v2.simulate?.opponentShape ? { opponentShape: v2.simulate.opponentShape } : {}),
          }));
          if (v2.simulate.selectedManager) setSelectedManagerState(v2.simulate.selectedManager);
          if (v2.simulate.playstyle) setPlaystyleState(v2.simulate.playstyle);
        }

        if (Array.isArray(v2.trainingSessions) && v2.trainingSessions.length > 0) {
          setTrainingLogsState(v2.trainingSessions as any);
        } else if (Array.isArray(v2.trainingLogs) && v2.trainingLogs.length > 0) {
          setTrainingLogsState(v2.trainingLogs);
        }

        if (v2.customEntries) {
          setCustomEntriesState(v2.customEntries);
        }
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  // Helper to persist snapshot to unified versioned key
  const persistStore = useCallback(
    (overrides?: Partial<UnifiedStoreData>) => {
      if (typeof window === "undefined") return;
      try {
        const currentData: UnifiedStoreData = {
          version: UNIFIED_STORE_VERSION,
          language,
          region,
          theme,
          tacticalSensitivity,
          captainId,
          viceCaptainId,
          activeTeamId,
          formation,
          activeManagerPlay,
          customEntries,
          squadLayout: {
            formationId: formation,
            slotAssignments: [],
            pitchAssignments: {},
          },
          simulatorSettings,
          trainingLogs,
          ...overrides,
        };
        const existing = readV2Store();
        const nextSim = {
          ...(existing.simulate || {}),
          ...(overrides?.simulatorSettings?.selectedManager ? { selectedManager: overrides.simulatorSettings.selectedManager } : {}),
          ...(overrides?.simulatorSettings?.playstyle ? { playstyle: overrides.simulatorSettings.playstyle } : {}),
          ...(overrides?.simulatorSettings?.opponentShape ? { opponentShape: overrides.simulatorSettings.opponentShape } : {}),
          ...(overrides?.simulatorSettings?.scenarioMode ? { scenarioMode: overrides.simulatorSettings.scenarioMode } : {}),
          ...(overrides?.activeManagerPlay !== undefined ? { activeManagerPlay: overrides.activeManagerPlay } : {}),
        };
        writeV2Store({
          ...currentData,
          simulate: nextSim,
        } as any);
      } catch {}
    },
    [
      language,
      region,
      theme,
      tacticalSensitivity,
      captainId,
      viceCaptainId,
      activeTeamId,
      formation,
      activeManagerPlay,
      customEntries,
      simulatorSettings,
      trainingLogs,
    ]
  );

  // Synchronize document dir (RTL vs LTR), lang attribute, and dynamic locale bundle
  const [t, setT] = useState<MergedDictionary>(() => getTranslations(DEFAULT_LANGUAGE.name));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const opt = findLanguage(language);
    if (opt) {
      document.documentElement.setAttribute("dir", opt.rtl ? "rtl" : "ltr");
      document.documentElement.setAttribute("lang", opt.code);
    }
    let cancelled = false;
    loadTranslations(language).then((dict) => {
      if (!cancelled) {
        setT(() => dict);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [language]);

  const setLanguage = useCallback(
    (lang: string) => {
      setLanguageState(lang);
      setStoredLanguage(lang);
      persistStore({ language: lang });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("meshmat:language_changed", { detail: { language: lang } }));
      }
    },
    [persistStore]
  );

  const setRegion = useCallback(
    (reg: string) => {
      setRegionState(reg);
      setStoredRegion(reg);
      persistStore({ region: reg });
    },
    [persistStore]
  );

  const setTheme = useCallback(
    (newTheme: "dark" | "light" | "vibrant") => {
      setThemeState(newTheme);
      setStoredTheme(newTheme);
      persistStore({ theme: newTheme });
      if (typeof window !== "undefined") {
        document.documentElement.setAttribute("data-theme", newTheme);
        window.dispatchEvent(new Event("meshmat:theme_changed"));
      }
    },
    [persistStore]
  );

  const setActiveTeamId = useCallback(
    (id: string) => {
      setActiveTeamIdState(id);
      persistStore({ activeTeamId: id });
    },
    [persistStore]
  );

  const setMatchFormat = useCallback(
    (fmt: MatchFormat) => {
      const normalized = normalizeMatchFormat(fmt);
      setMatchFormatState(normalized);
      const existing = readV2Store();
      writeV2Store({
        ...existing,
        matchFormat: normalized,
      });
    },
    []
  );

  const setSelectedManager = useCallback(
    (mgr: string) => {
      setSelectedManagerState(mgr);
      setSimulatorSettingsState((prev) => {
        const next = { ...prev, selectedManager: mgr };
        persistStore({ simulatorSettings: next });
        return next;
      });
    },
    [persistStore]
  );

  const setPlaystyle = useCallback(
    (style: string) => {
      setPlaystyleState(style);
      setSimulatorSettingsState((prev) => {
        const next = { ...prev, playstyle: style };
        persistStore({ simulatorSettings: next });
        return next;
      });
    },
    [persistStore]
  );

  const setFormation = useCallback(
    (form: string) => {
      setFormationState(form);
      persistStore({ formation: form });
    },
    [persistStore]
  );

  const setCaptainId = useCallback(
    (id: string | null) => {
      setCaptainIdState(id);
      setStoredArmbands(id, viceCaptainId);
      persistStore({ captainId: id });
    },
    [viceCaptainId, persistStore]
  );

  const setViceCaptainId = useCallback(
    (id: string | null) => {
      setViceCaptainIdState(id);
      setStoredArmbands(captainId, id);
      persistStore({ viceCaptainId: id });
    },
    [captainId, persistStore]
  );

  const setTacticalSensitivity = useCallback(
    (val: number) => {
      const clamped = Math.max(25, Math.min(100, Math.round(val)));
      setTacticalSensitivityState(clamped);
      setStoredTacticalSensitivity(clamped);
      persistStore({ tacticalSensitivity: clamped });
    },
    [persistStore]
  );

  const setActiveManagerPlay = useCallback(
    (play: ActiveManagerPlay | null) => {
      setActiveManagerPlayState(play);
      persistStore({ activeManagerPlay: play });
    },
    [persistStore]
  );

  const setSimulatorSettings = useCallback(
    (settings: Partial<SimulatorRunSettings>) => {
      setSimulatorSettingsState((prev) => {
        const next = { ...prev, ...settings };
        persistStore({ simulatorSettings: next });
        return next;
      });
    },
    [persistStore]
  );

  const setTrainingLogs = useCallback(
    (logs: TrainingLogEntry[]) => {
      setTrainingLogsState(logs);
      persistStore({ trainingLogs: logs });
    },
    [persistStore]
  );

  const setCustomEntry = useCallback(
    (key: string, val: any) => {
      setCustomEntriesState((prev) => {
        const next = { ...prev, [key]: val };
        persistStore({ customEntries: next });
        return next;
      });
    },
    [persistStore]
  );

  return (
    <AppStoreContext.Provider
      value={{
        language,
        region,
        theme,
        setLanguage,
        setRegion,
        setTheme,
        t,
        activeTeamId,
        setActiveTeamId,
        matchFormat,
        setMatchFormat,
        selectedManager,
        setSelectedManager,
        playstyle,
        setPlaystyle,
        formation,
        setFormation,
        captainId,
        setCaptainId,
        viceCaptainId,
        setViceCaptainId,
        tacticalSensitivity,
        setTacticalSensitivity,
        activeManagerPlay,
        setActiveManagerPlay,
        simulatorSettings,
        setSimulatorSettings,
        trainingLogs,
        setTrainingLogs,
        customEntries,
        setCustomEntry,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreState {
  const context = useContext(AppStoreContext);
  if (!context) {
    return {
      language: "English",
      region: "England",
      theme: "dark",
      setLanguage: () => {},
      setRegion: () => {},
      setTheme: () => {},
      t: getTranslations("English"),
      activeTeamId: "team_demo",
      setActiveTeamId: () => {},
      matchFormat: "11v11",
      setMatchFormat: () => {},
      selectedManager: "Brian Clough",
      setSelectedManager: () => {},
      playstyle: "possession",
      setPlaystyle: () => {},
      formation: "4-3-3",
      setFormation: () => {},
      captainId: null,
      setCaptainId: () => {},
      viceCaptainId: null,
      setViceCaptainId: () => {},
      tacticalSensitivity: 75,
      setTacticalSensitivity: () => {},
      activeManagerPlay: null,
      setActiveManagerPlay: () => {},
      simulatorSettings: DEFAULT_STORE_DATA.simulatorSettings,
      setSimulatorSettings: () => {},
      trainingLogs: [],
      setTrainingLogs: () => {},
      customEntries: {},
      setCustomEntry: () => {},
    };
  }
  return context;
}
