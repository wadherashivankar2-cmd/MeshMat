"use client";

import React, { createContext, useContext, useState, useLayoutEffect, useEffect, useCallback } from "react";
import { getTranslations, MergedDictionary } from "./i18n";
import { DEFAULT_LANGUAGE, getStoredLanguage, setStoredLanguage, findLanguage } from "./languages";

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
  activeTeamId: string;
  formation: string;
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
  setLanguage: (lang: string) => void;
  setRegion: (reg: string) => void;
  t: MergedDictionary;

  // Active Team & Session
  activeTeamId: string;
  setActiveTeamId: (id: string) => void;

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
  activeTeamId: "team_demo",
  formation: "4-3-3",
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
  const [activeTeamId, setActiveTeamIdState] = useState<string>("team_demo");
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
      const raw = localStorage.getItem(UNIFIED_STORE_KEY);
      if (raw) {
        const parsed: UnifiedStoreData = JSON.parse(raw);
        if (parsed && parsed.version === UNIFIED_STORE_VERSION) {
          if (parsed.language) setLanguageState(parsed.language);
          if (parsed.region) setRegionState(parsed.region);
          if (parsed.activeTeamId) setActiveTeamIdState(parsed.activeTeamId);
          if (parsed.formation) setFormationState(parsed.formation);
          if (parsed.simulatorSettings) {
            setSimulatorSettingsState(parsed.simulatorSettings);
            if (parsed.simulatorSettings.selectedManager) {
              setSelectedManagerState(parsed.simulatorSettings.selectedManager);
            }
            if (parsed.simulatorSettings.playstyle) {
              setPlaystyleState(parsed.simulatorSettings.playstyle);
            }
          }
          if (Array.isArray(parsed.trainingLogs)) {
            setTrainingLogsState(parsed.trainingLogs);
          }
          if (parsed.customEntries) {
            setCustomEntriesState(parsed.customEntries);
          }
        }
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  // Helper to persist snapshot to versioned key
  const persistStore = useCallback(
    (overrides?: Partial<UnifiedStoreData>) => {
      if (typeof window === "undefined") return;
      try {
        const currentData: UnifiedStoreData = {
          version: UNIFIED_STORE_VERSION,
          language,
          region,
          activeTeamId,
          formation,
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
        localStorage.setItem(UNIFIED_STORE_KEY, JSON.stringify(currentData));
      } catch {}
    },
    [language, region, activeTeamId, formation, customEntries, simulatorSettings, trainingLogs]
  );

  // Synchronize document dir (RTL vs LTR) and lang attribute safely
  useEffect(() => {
    if (typeof window === "undefined") return;
    const opt = findLanguage(language);
    if (opt) {
      document.documentElement.setAttribute("dir", opt.rtl ? "rtl" : "ltr");
      document.documentElement.setAttribute("lang", opt.code);
    }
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
      persistStore({ region: reg });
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

  const setCaptainId = useCallback((id: string | null) => {
    setCaptainIdState(id);
  }, []);

  const setViceCaptainId = useCallback((id: string | null) => {
    setViceCaptainIdState(id);
  }, []);

  const setTacticalSensitivity = useCallback((val: number) => {
    const clamped = Math.max(25, Math.min(100, Math.round(val)));
    setTacticalSensitivityState(clamped);
  }, []);

  const setActiveManagerPlay = useCallback((play: ActiveManagerPlay | null) => {
    setActiveManagerPlayState(play);
  }, []);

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

  const t = getTranslations(language);

  return (
    <AppStoreContext.Provider
      value={{
        language,
        region,
        setLanguage,
        setRegion,
        t,
        activeTeamId,
        setActiveTeamId,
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
      setLanguage: () => {},
      setRegion: () => {},
      t: getTranslations("English"),
      activeTeamId: "team_demo",
      setActiveTeamId: () => {},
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
