export type OpponentShape = "5_4_1" | "4_4_2" | "4_3_3" | "3_5_2";

export interface OpponentMarker {
  id: string;
  number: number;
  name: string;
  x: number;
  y: number;
  role: string;
}

/**
 * Returns 11 tactical opponent markers positioned on the pitch in defending/pressing structure (mirrored towards right goal)
 */
export function getOpponent11(shape: OpponentShape | string): OpponentMarker[] {
  switch (shape) {
    case "5_4_1":
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_rwb", number: 2, name: "RWB", role: "RWB", x: 74, y: 16 },
        { id: "opp_rcb", number: 4, name: "RCB", role: "CB", x: 76, y: 32 },
        { id: "opp_cb", number: 5, name: "CB", role: "CB", x: 78, y: 50 },
        { id: "opp_lcb", number: 6, name: "LCB", role: "CB", x: 76, y: 68 },
        { id: "opp_lwb", number: 3, name: "LWB", role: "LWB", x: 74, y: 84 },
        { id: "opp_rm", number: 7, name: "RM", role: "RM", x: 58, y: 20 },
        { id: "opp_rcm", number: 8, name: "CM", role: "CM", x: 60, y: 40 },
        { id: "opp_lcm", number: 10, name: "CM", role: "CM", x: 60, y: 60 },
        { id: "opp_lm", number: 11, name: "LM", role: "LM", x: 58, y: 80 },
        { id: "opp_st", number: 9, name: "ST", role: "ST", x: 45, y: 50 },
      ];
    case "4_3_3":
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_rb", number: 2, name: "RB", role: "RB", x: 76, y: 18 },
        { id: "opp_rcb", number: 4, name: "RCB", role: "CB", x: 78, y: 38 },
        { id: "opp_lcb", number: 5, name: "LCB", role: "CB", x: 78, y: 62 },
        { id: "opp_lb", number: 3, name: "LB", role: "LB", x: 76, y: 82 },
        { id: "opp_dm", number: 6, name: "DM", role: "DM", x: 66, y: 50 },
        { id: "opp_rcm", number: 8, name: "CM", role: "CM", x: 58, y: 36 },
        { id: "opp_lcm", number: 10, name: "CM", role: "CM", x: 58, y: 64 },
        { id: "opp_rw", number: 7, name: "RW", role: "RW", x: 42, y: 22 },
        { id: "opp_st", number: 9, name: "ST", role: "ST", x: 38, y: 50 },
        { id: "opp_lw", number: 11, name: "LW", role: "LW", x: 42, y: 78 },
      ];
    case "3_5_2":
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_rcb", number: 4, name: "RCB", role: "CB", x: 78, y: 28 },
        { id: "opp_cb", number: 5, name: "CB", role: "CB", x: 80, y: 50 },
        { id: "opp_lcb", number: 6, name: "LCB", role: "CB", x: 78, y: 72 },
        { id: "opp_rwb", number: 2, name: "RWB", role: "RWB", x: 62, y: 14 },
        { id: "opp_dm", number: 8, name: "DM", role: "DM", x: 66, y: 50 },
        { id: "opp_rcm", number: 7, name: "CM", role: "CM", x: 56, y: 35 },
        { id: "opp_lcm", number: 10, name: "CM", role: "CM", x: 56, y: 65 },
        { id: "opp_lwb", number: 3, name: "LWB", role: "LWB", x: 62, y: 86 },
        { id: "opp_rst", number: 9, name: "ST", role: "ST", x: 42, y: 40 },
        { id: "opp_lst", number: 11, name: "ST", role: "ST", x: 42, y: 60 },
      ];
    case "4_4_2":
    default:
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_rb", number: 2, name: "RB", role: "RB", x: 76, y: 16 },
        { id: "opp_rcb", number: 4, name: "RCB", role: "CB", x: 78, y: 38 },
        { id: "opp_lcb", number: 5, name: "LCB", role: "CB", x: 78, y: 62 },
        { id: "opp_lb", number: 3, name: "LB", role: "LB", x: 76, y: 84 },
        { id: "opp_rm", number: 7, name: "RM", role: "RM", x: 60, y: 18 },
        { id: "opp_rcm", number: 8, name: "CM", role: "CM", x: 62, y: 38 },
        { id: "opp_lcm", number: 10, name: "CM", role: "CM", x: 62, y: 62 },
        { id: "opp_lm", number: 11, name: "LM", role: "LM", x: 60, y: 82 },
        { id: "opp_rst", number: 9, name: "ST", role: "ST", x: 44, y: 42 },
        { id: "opp_lst", number: 19, name: "ST", role: "ST", x: 44, y: 58 },
      ];
  }
}
