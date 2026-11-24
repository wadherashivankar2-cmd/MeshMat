"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getTranslations, TranslationDictionary } from "./i18n";
import { DEFAULT_LANGUAGE, getStoredLanguage, setStoredLanguage } from "./languages";

export interface ActiveManagerPlay {
  manager: string;
  instruction: string;
  playstyle: string;
  timestamp: number;
}

export interface AppStoreState {
  // Localization & Region
  language: string;
  region: string;
  setLanguage: (lang: string) => void;
  setRegion: (reg: string) => void;
  t: TranslationDictionary;

  // Active Team & Session
  activeTeamId: string;
  setActiveTeamId: (id: string) => void;

  // Tactical Simulation & Manager
  selectedManager: "Brian Clough" | "Pep Guardiola" | "José Mourinho" | "Ralf Rangnick" | string;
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

  // Tactical Sensitivity (Simulation Pressing / Response)
  tacticalSensitivity: number; // 25 to 100
  setTacticalSensitivity: (val: number) => void;

  // Persistent Manager Play
  activeManagerPlay: ActiveManagerPlay | null;
  setActiveManagerPlay: (play: ActiveManagerPlay | null) => void;
}

const AppStoreContext = createContext<AppStoreState | undefined>(undefined);

const STORAGE_KEYS = {
  LANGUAGE: "meshmat_preferred_language",
  REGION: "meshmat_selected_region",
  TEAM_ID: "meshmat_active_team_id",
  MANAGER: "meshmat_selected_manager",
  PLAYSTYLE: "meshmat_selected_playstyle",
  FORMATION: "meshmat_selected_formation",
  CAPTAIN: "meshmat_captain_id",
  VICE_CAPTAIN: "meshmat_vice_captain_id",
  TACTICAL_SENSITIVITY: "meshmat_tactical_sensitivity",
  ACTIVE_MANAGER_PLAY: "meshmat_active_manager_play",
};

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<string>("English");
  const [region, setRegionState] = useState<string>("England");
  const [activeTeamId, setActiveTeamIdState] = useState<string>("team_demo");
  const [selectedManager, setSelectedManagerState] = useState<string>("Brian Clough");
  const [playstyle, setPlaystyleState] = useState<string>("possession");
  const [formation, setFormationState] = useState<string>("4-3-3");
  const [captainId, setCaptainIdState] = useState<string | null>("ply_04"); // Jaap Stam
  const [viceCaptainId, setViceCaptainIdState] = useState<string | null>("ply_03"); // Thiago Silva
  const [tacticalSensitivity, setTacticalSensitivityState] = useState<number>(75);
  const [activeManagerPlay, setActiveManagerPlayState] = useState<ActiveManagerPlay | null>({
    manager: "Brian Clough",
    instruction: "Pragmatic transitions: release early into space behind the pressing line.",
    playstyle: "counter_attack",
    timestamp: Date.now(),
  });

  // Hydrate from localStorage once on client
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const storedLang = localStorage.getItem(STORAGE_KEYS.LANGUAGE) || getStoredLanguage();
      if (storedLang) setLanguageState(storedLang);

      const storedReg = localStorage.getItem(STORAGE_KEYS.REGION);
      if (storedReg) setRegionState(storedReg);

      const storedTeam = localStorage.getItem(STORAGE_KEYS.TEAM_ID);
      if (storedTeam) setActiveTeamIdState(storedTeam);

      const storedMgr = localStorage.getItem(STORAGE_KEYS.MANAGER);
      if (storedMgr) setSelectedManagerState(storedMgr);

      const storedPlay = localStorage.getItem(STORAGE_KEYS.PLAYSTYLE);
      if (storedPlay) setPlaystyleState(storedPlay);

      const storedForm = localStorage.getItem(STORAGE_KEYS.FORMATION);
      if (storedForm) setFormationState(storedForm);

      const storedCap = localStorage.getItem(STORAGE_KEYS.CAPTAIN);
      if (storedCap) setCaptainIdState(storedCap);

      const storedVC = localStorage.getItem(STORAGE_KEYS.VICE_CAPTAIN);
      if (storedVC) setViceCaptainIdState(storedVC);

      const storedSens = localStorage.getItem(STORAGE_KEYS.TACTICAL_SENSITIVITY);
      if (storedSens) {
        const parsed = parseInt(storedSens, 10);
        if (!isNaN(parsed) && parsed >= 20 && parsed <= 100) {
          setTacticalSensitivityState(parsed);
        }
      }

      const storedPlayRun = localStorage.getItem(STORAGE_KEYS.ACTIVE_MANAGER_PLAY);
      if (storedPlayRun) {
        try {
          const parsedPlay = JSON.parse(storedPlayRun);
          if (parsedPlay && parsedPlay.manager) {
            setActiveManagerPlayState(parsedPlay);
          }
        } catch {}
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    setStoredLanguage(lang);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.LANGUAGE, lang);
        window.dispatchEvent(new CustomEvent("meshmat:language_changed", { detail: { language: lang } }));
      } catch {}
    }
  }, []);

  const setRegion = useCallback((reg: string) => {
    setRegionState(reg);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.REGION, reg);
      } catch {}
    }
  }, []);

  const setActiveTeamId = useCallback((id: string) => {
    setActiveTeamIdState(id);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.TEAM_ID, id);
      } catch {}
    }
  }, []);

  const setSelectedManager = useCallback((mgr: string) => {
    setSelectedManagerState(mgr);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.MANAGER, mgr);
      } catch {}
    }
  }, []);

  const setPlaystyle = useCallback((style: string) => {
    setPlaystyleState(style);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.PLAYSTYLE, style);
      } catch {}
    }
  }, []);

  const setFormation = useCallback((form: string) => {
    setFormationState(form);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.FORMATION, form);
      } catch {}
    }
  }, []);

  const setCaptainId = useCallback((id: string | null) => {
    setCaptainIdState(id);
    if (typeof window !== "undefined") {
      try {
        if (id) localStorage.setItem(STORAGE_KEYS.CAPTAIN, id);
        else localStorage.removeItem(STORAGE_KEYS.CAPTAIN);
      } catch {}
    }
  }, []);

  const setViceCaptainId = useCallback((id: string | null) => {
    setViceCaptainIdState(id);
    if (typeof window !== "undefined") {
      try {
        if (id) localStorage.setItem(STORAGE_KEYS.VICE_CAPTAIN, id);
        else localStorage.removeItem(STORAGE_KEYS.VICE_CAPTAIN);
      } catch {}
    }
  }, []);

  const setTacticalSensitivity = useCallback((val: number) => {
    const clamped = Math.max(25, Math.min(100, Math.round(val)));
    setTacticalSensitivityState(clamped);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.TACTICAL_SENSITIVITY, clamped.toString());
      } catch {}
    }
  }, []);

  const setActiveManagerPlay = useCallback((play: ActiveManagerPlay | null) => {
    setActiveManagerPlayState(play);
    if (typeof window !== "undefined") {
      try {
        if (play) {
          localStorage.setItem(STORAGE_KEYS.ACTIVE_MANAGER_PLAY, JSON.stringify(play));
        } else {
          localStorage.removeItem(STORAGE_KEYS.ACTIVE_MANAGER_PLAY);
        }
      } catch {}
    }
  }, []);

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
      captainId: "ply_04",
      setCaptainId: () => {},
      viceCaptainId: "ply_03",
      setViceCaptainId: () => {},
      tacticalSensitivity: 75,
      setTacticalSensitivity: () => {},
      activeManagerPlay: null,
      setActiveManagerPlay: () => {},
    };
  }
  return context;
}
