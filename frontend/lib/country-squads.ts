import { PlayerRosterItem } from "./api";
import { SAMPLE_NEUTRAL_XI } from "./neutral-squad";

export interface CountrySquadData {
  formation: string;
  formationName: string;
  players: PlayerRosterItem[];
}

export function getCountrySquad(countryName: string): CountrySquadData {
  return {
    formation: "4-3-3",
    formationName: "4-3-3 Attacking Possession",
    players: SAMPLE_NEUTRAL_XI.map((p) => ({ ...p })),
  };
}
