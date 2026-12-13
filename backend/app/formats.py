"""Shared Multi-Format Registry (5v5, 7v7, 9v9, 11v11) for MeshMat Backend.

Single source of truth mirroring frontend/lib/formats.ts for pitch dimensions,
token scale, offside rules, GK outlet rules, and authentic formations.
"""

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel

MatchFormat = Literal["5v5", "7v7", "9v9", "11v11"]
VALID_MATCH_FORMATS = ("5v5", "7v7", "9v9", "11v11")


class FormatSlotDef(BaseModel):
    id: str
    label: str
    role: str
    x: float
    y: float
    portraitX: float
    portraitY: float


class FormatFormationDef(BaseModel):
    id: str
    name: str
    slots: List[FormatSlotDef]


class FormatConfig(BaseModel):
    id: MatchFormat
    label: str
    subtitle: str
    playerCount: int
    outfieldCount: int
    pitchWidthM: int
    pitchLengthM: int
    tokenScale: float
    offsideRule: str
    gkOutletRule: str
    gkBackPassOutlet: bool
    maxEffectiveShotM: int
    interceptionCorridorScale: float
    pressTurnoverDecayScale: float
    defaultFormationId: str
    formations: List[FormatFormationDef]


def _slot(slot_id: str, label: str, role: str, px: float, py: float) -> FormatSlotDef:
    return FormatSlotDef(
        id=slot_id,
        label=label,
        role=role,
        x=100.0 - py,
        y=px,
        portraitX=px,
        portraitY=py,
    )


FORMAT_REGISTRY: Dict[MatchFormat, FormatConfig] = {
    "5v5": FormatConfig(
        id="5v5",
        label="5v5",
        subtitle="4 + 1 GK",
        playerCount=5,
        outfieldCount=4,
        pitchWidthM=25,
        pitchLengthM=40,
        tokenScale=1.55,
        offsideRule="none",
        gkOutletRule="sweeper_pivot",
        gkBackPassOutlet=True,
        maxEffectiveShotM=16,
        interceptionCorridorScale=1.45,
        pressTurnoverDecayScale=1.85,
        defaultFormationId="1-2-1",
        formations=[
            FormatFormationDef(
                id="1-2-1",
                name="1-2-1 Diamond",
                slots=[
                    _slot("gk", "GK", "Sweeper Keeper", 50, 92),
                    _slot("fixo", "FIXO", "Anchor (Fixo)", 50, 74),
                    _slot("ala_l", "ALA_L", "Left Wing (Ala)", 20, 52),
                    _slot("ala_r", "ALA_R", "Right Wing (Ala)", 80, 52),
                    _slot("pivo", "PIVO", "Target Pivot (Pivo)", 50, 26),
                ],
            ),
            FormatFormationDef(
                id="2-2",
                name="2-2 Box",
                slots=[
                    _slot("gk", "GK", "Sweeper Keeper", 50, 92),
                    _slot("ld", "LD", "Left Defender", 30, 72),
                    _slot("rd", "RD", "Right Defender", 70, 72),
                    _slot("lf", "LF", "Left Forward", 30, 32),
                    _slot("rf", "RF", "Right Forward", 70, 32),
                ],
            ),
            FormatFormationDef(
                id="3-1",
                name="3-1 Low Block",
                slots=[
                    _slot("gk", "GK", "Sweeper Keeper", 50, 92),
                    _slot("ld", "LD", "Left Defender", 22, 74),
                    _slot("cd", "CD", "Central Defender", 50, 76),
                    _slot("rd", "RD", "Right Defender", 78, 74),
                    _slot("pivo", "PIVO", "Target Pivot (Pivo)", 50, 28),
                ],
            ),
        ],
    ),
    "7v7": FormatConfig(
        id="7v7",
        label="7v7",
        subtitle="6 + 1 GK",
        playerCount=7,
        outfieldCount=6,
        pitchWidthM=40,
        pitchLengthM=60,
        tokenScale=1.30,
        offsideRule="retreat_line",
        gkOutletRule="cb_distribution",
        gkBackPassOutlet=True,
        maxEffectiveShotM=22,
        interceptionCorridorScale=1.25,
        pressTurnoverDecayScale=1.40,
        defaultFormationId="2-3-1",
        formations=[
            FormatFormationDef(
                id="2-3-1",
                name="2-3-1 Standard",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 32, 76),
                    _slot("rcb", "RCB", "Right Centre Back", 68, 76),
                    _slot("lm", "LM", "Left Midfielder", 18, 52),
                    _slot("cm", "CM", "Central Midfielder", 50, 54),
                    _slot("rm", "RM", "Right Midfielder", 82, 52),
                    _slot("st", "ST", "Striker", 50, 24),
                ],
            ),
            FormatFormationDef(
                id="3-2-1",
                name="3-2-1 Compact",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 22, 76),
                    _slot("cb", "CB", "Centre Back", 50, 78),
                    _slot("rcb", "RCB", "Right Centre Back", 78, 76),
                    _slot("lcm", "LCM", "Left Central Midfielder", 36, 50),
                    _slot("rcm", "RCM", "Right Central Midfielder", 64, 50),
                    _slot("st", "ST", "Striker", 50, 24),
                ],
            ),
            FormatFormationDef(
                id="2-1-2-1",
                name="2-1-2-1 Diamond",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 32, 78),
                    _slot("rcb", "RCB", "Right Centre Back", 68, 78),
                    _slot("cdm", "CDM", "Defensive Midfielder", 50, 62),
                    _slot("lam", "LAM", "Left Attacking Midfielder", 26, 42),
                    _slot("ram", "RAM", "Right Attacking Midfielder", 74, 42),
                    _slot("st", "ST", "Striker", 50, 22),
                ],
            ),
        ],
    ),
    "9v9": FormatConfig(
        id="9v9",
        label="9v9",
        subtitle="8 + 1 GK",
        playerCount=9,
        outfieldCount=8,
        pitchWidthM=55,
        pitchLengthM=75,
        tokenScale=1.15,
        offsideRule="final_third",
        gkOutletRule="standard",
        gkBackPassOutlet=False,
        maxEffectiveShotM=26,
        interceptionCorridorScale=1.12,
        pressTurnoverDecayScale=1.18,
        defaultFormationId="3-2-3",
        formations=[
            FormatFormationDef(
                id="3-2-3",
                name="3-2-3 (4-3-3 Hybrid)",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 24, 78),
                    _slot("cb", "CB", "Centre Back", 50, 80),
                    _slot("rcb", "RCB", "Right Centre Back", 76, 78),
                    _slot("lcm", "LCM", "Left Central Midfielder", 36, 56),
                    _slot("rcm", "RCM", "Right Central Midfielder", 64, 56),
                    _slot("lw", "LW", "Left Winger", 18, 30),
                    _slot("st", "ST", "Striker", 50, 22),
                    _slot("rw", "RW", "Right Winger", 82, 30),
                ],
            ),
            FormatFormationDef(
                id="3-3-2",
                name="3-3-2 Control",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 24, 78),
                    _slot("cb", "CB", "Centre Back", 50, 80),
                    _slot("rcb", "RCB", "Right Centre Back", 76, 78),
                    _slot("lm", "LM", "Left Midfielder", 20, 54),
                    _slot("cm", "CM", "Central Midfielder", 50, 56),
                    _slot("rm", "RM", "Right Midfielder", 80, 54),
                    _slot("ls", "LS", "Left Striker", 38, 25),
                    _slot("rs", "RS", "Right Striker", 62, 25),
                ],
            ),
            FormatFormationDef(
                id="2-4-2",
                name="2-4-2 High Press",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 92),
                    _slot("lcb", "LCB", "Left Centre Back", 34, 76),
                    _slot("rcb", "RCB", "Right Centre Back", 66, 76),
                    _slot("lm", "LM", "Left Midfielder", 16, 52),
                    _slot("lcm", "LCM", "Left Central Midfielder", 40, 56),
                    _slot("rcm", "RCM", "Right Central Midfielder", 60, 56),
                    _slot("rm", "RM", "Right Midfielder", 84, 52),
                    _slot("ls", "LS", "Left Striker", 38, 24),
                    _slot("rs", "RS", "Right Striker", 62, 24),
                ],
            ),
        ],
    ),
    "11v11": FormatConfig(
        id="11v11",
        label="11v11",
        subtitle="10 + 1 GK",
        playerCount=11,
        outfieldCount=10,
        pitchWidthM=68,
        pitchLengthM=105,
        tokenScale=1.0,
        offsideRule="full",
        gkOutletRule="standard",
        gkBackPassOutlet=False,
        maxEffectiveShotM=30,
        interceptionCorridorScale=1.0,
        pressTurnoverDecayScale=1.0,
        defaultFormationId="4-3-3",
        formations=[
            FormatFormationDef(
                id="4-3-3",
                name="4-3-3 Flat",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 88),
                    _slot("lb", "LB", "Left Back", 16, 72),
                    _slot("lcb", "CB", "Left Centre Back", 38, 72),
                    _slot("rcb", "CB", "Right Centre Back", 62, 72),
                    _slot("rb", "RB", "Right Back", 84, 72),
                    _slot("lcm", "CM", "Left Central Midfielder", 26, 48),
                    _slot("cm", "CM", "Central Midfielder", 50, 48),
                    _slot("rcm", "CM", "Right Central Midfielder", 74, 48),
                    _slot("lw", "LW", "Left Winger", 18, 22),
                    _slot("st", "ST", "Striker", 50, 16),
                    _slot("rw", "RW", "Right Winger", 82, 22),
                ],
            ),
            FormatFormationDef(
                id="4-2-3-1",
                name="4-2-3-1 Balanced",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 88),
                    _slot("lb", "LB", "Left Back", 16, 72),
                    _slot("lcb", "CB", "Left Centre Back", 38, 72),
                    _slot("rcb", "CB", "Right Centre Back", 62, 72),
                    _slot("rb", "RB", "Right Back", 84, 72),
                    _slot("ldm", "DM", "Left Defensive Midfielder", 36, 56),
                    _slot("rdm", "DM", "Right Defensive Midfielder", 64, 56),
                    _slot("lam", "LAM", "Left Attacking Midfielder", 22, 36),
                    _slot("cam", "CAM", "Central Attacking Midfielder", 50, 34),
                    _slot("ram", "RAM", "Right Attacking Midfielder", 78, 36),
                    _slot("st", "ST", "Striker", 50, 16),
                ],
            ),
            FormatFormationDef(
                id="3-5-2",
                name="3-5-2 Wing-Backs",
                slots=[
                    _slot("gk", "GK", "Goalkeeper", 50, 88),
                    _slot("lcb", "CB", "Left Centre Back", 26, 72),
                    _slot("cb", "CB", "Sweeper CB", 50, 74),
                    _slot("rcb", "CB", "Right Centre Back", 74, 72),
                    _slot("lwb", "LWB", "Left Wing-Back", 12, 46),
                    _slot("lcm", "CM", "Left Central Midfielder", 34, 48),
                    _slot("dm", "DM", "Deep Anchor", 50, 56),
                    _slot("rcm", "CM", "Right Central Midfielder", 66, 48),
                    _slot("rwb", "RWB", "Right Wing-Back", 88, 46),
                    _slot("lst", "ST", "Left Striker", 38, 18),
                    _slot("rst", "ST", "Right Striker", 62, 18),
                ],
            ),
        ],
    ),
}


def normalize_match_format(raw: Optional[str]) -> MatchFormat:
    val = (raw or "").strip().lower()
    if val in ("5v5", "7v7", "9v9", "11v11"):
        return val  # type: ignore[return-value]
    return "11v11"


def get_format_config(raw: Optional[str]) -> FormatConfig:
    return FORMAT_REGISTRY[normalize_match_format(raw)]
