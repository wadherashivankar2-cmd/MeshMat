/**
 * MeshMat Individual Player Improvement Lab Drill Catalog
 * 12 Comprehensive Player Weaknesses & Tactical Improvement Drills
 */

export interface DrillStepCoordinates {
  player1: { x: number; y: number; label?: string };
  player2?: { x: number; y: number; label?: string };
  defender?: { x: number; y: number; label?: string };
  defender2?: { x: number; y: number; label?: string };
  ball: { x: number; y: number };
  targetGate?: { x1: number; y1: number; x2: number; y2: number };
  targetGate2?: { x1: number; y1: number; x2: number; y2: number };
  cones?: Array<{ x: number; y: number }>;
  phaseName: string;
}

export interface DrillDefinition {
  id: string;
  slug: string;
  title: string;
  category: "Technical" | "Tactical" | "Physical" | "Vision" | "Defending" | "Finishing";
  image: string;
  benefitBadge: string;
  microCues: [string, string, string];
  duration: number; // minutes
  intensity: string;
  setup: string;
  description: string;
  steps: [DrillStepCoordinates, DrillStepCoordinates, DrillStepCoordinates];
  tags: string[];
}

export const DRILLS_CATALOG: DrillDefinition[] = [
  {
    id: "first-touch",
    slug: "first-touch",
    title: "First Touch & Close Control",
    category: "Technical",
    image: "/images/drills/first-touch.jpg",
    benefitBadge: "+18% Press Escape Rate",
    microCues: [
      "Cushion with soft ankle angle",
      "Direct touch into open space",
      "Scan shoulder before ball arrival",
    ],
    duration: 15,
    intensity: "High • Match Intensity",
    setup: "12x12m rondo box with 4 directional escape gates and rapid server.",
    description: "Train first-touch orientation away from pressing shadow into progressive passing channels.",
    tags: ["touch", "control", "cushion", "trap", "receive", "first touch"],
    steps: [
      {
        phaseName: "Server Delivery",
        player1: { x: 50, y: 50, label: "P1" },
        player2: { x: 25, y: 30, label: "Server" },
        defender: { x: 62, y: 48, label: "Press" },
        ball: { x: 30, y: 35 },
        targetGate: { x1: 75, y1: 20, x2: 85, y2: 20 },
        cones: [{ x: 45, y: 35 }, { x: 55, y: 35 }, { x: 45, y: 65 }, { x: 55, y: 65 }],
      },
      {
        phaseName: "Cushioned Directional Touch",
        player1: { x: 53, y: 40, label: "P1" },
        player2: { x: 25, y: 30, label: "Server" },
        defender: { x: 58, y: 52, label: "Press" },
        ball: { x: 55, y: 38 },
        targetGate: { x1: 75, y1: 20, x2: 85, y2: 20 },
        cones: [{ x: 45, y: 35 }, { x: 55, y: 35 }, { x: 45, y: 65 }, { x: 55, y: 65 }],
      },
      {
        phaseName: "Gate Acceleration & Release",
        player1: { x: 78, y: 25, label: "P1" },
        player2: { x: 30, y: 28, label: "Server" },
        defender: { x: 55, y: 55, label: "Press" },
        ball: { x: 80, y: 20 },
        targetGate: { x1: 75, y1: 20, x2: 85, y2: 20 },
        cones: [{ x: 45, y: 35 }, { x: 55, y: 35 }, { x: 45, y: 65 }, { x: 55, y: 65 }],
      },
    ],
  },
  {
    id: "scanning-vision",
    slug: "scanning-vision",
    title: "Scanning & Vision (Half-Turn)",
    category: "Vision",
    image: "/images/drills/scanning-vision.jpg",
    benefitBadge: "+24% Scanning Frequency",
    microCues: [
      "Pre-scan opposite shoulder early",
      "Receive open on back foot",
      "Identify forward runner with speed",
    ],
    duration: 20,
    intensity: "Medium-High • Vision Focus",
    setup: "Central diamond with 3 visual cue gates and weak-side progressive runner.",
    description: "Develop 360-degree environmental awareness and open body shape on reception.",
    tags: ["scan", "vision", "half-turn", "shoulder", "aware", "look", "back foot", "blindside"],
    steps: [
      {
        phaseName: "Pre-Reception Shoulder Scan",
        player1: { x: 48, y: 52, label: "Midfielder" },
        player2: { x: 20, y: 70, label: "Center-Back" },
        defender: { x: 50, y: 36, label: "Cover" },
        ball: { x: 26, y: 66 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 35, y: 40 }, { x: 65, y: 40 }, { x: 35, y: 60 }, { x: 65, y: 60 }],
      },
      {
        phaseName: "Back-Foot Half-Turn",
        player1: { x: 54, y: 48, label: "Midfielder" },
        player2: { x: 25, y: 68, label: "Center-Back" },
        defender: { x: 46, y: 34, label: "Cover" },
        ball: { x: 56, y: 45 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 35, y: 40 }, { x: 65, y: 40 }, { x: 35, y: 60 }, { x: 65, y: 60 }],
      },
      {
        phaseName: "Forward Needle Pass",
        player1: { x: 60, y: 44, label: "Midfielder" },
        player2: { x: 84, y: 32, label: "Winger" },
        defender: { x: 45, y: 32, label: "Cover" },
        ball: { x: 82, y: 31 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 35, y: 40 }, { x: 65, y: 40 }, { x: 35, y: 60 }, { x: 65, y: 60 }],
      },
    ],
  },
  {
    id: "line-breaking-pass",
    slug: "line-breaking-pass",
    title: "Line-Breaking Passing",
    category: "Technical",
    image: "/images/drills/line-breaking-pass.jpg",
    benefitBadge: "+22% Progressive Pass Rate",
    microCues: [
      "Disguise pass with body angle",
      "Punch firmly between defensive lines",
      "Target receiver's front lead foot",
    ],
    duration: 20,
    intensity: "Match Tempo",
    setup: "Two opposing defensive dummies creating a 4m central vertical corridor.",
    description: "Master disguise and driven zip passes through compressed opponent midfields.",
    tags: ["pass", "line-breaking", "progressive", "penetrate", "punch", "through"],
    steps: [
      {
        phaseName: "Shape Body to Disguise",
        player1: { x: 25, y: 50, label: "Deep Pivot" },
        player2: { x: 75, y: 42, label: "Attacking Mid" },
        defender: { x: 50, y: 38, label: "Midfielder 1" },
        defender2: { x: 50, y: 62, label: "Midfielder 2" },
        ball: { x: 28, y: 50 },
        targetGate: { x1: 72, y1: 36, x2: 78, y2: 36 },
      },
      {
        phaseName: "Punch Through Central Gap",
        player1: { x: 28, y: 50, label: "Deep Pivot" },
        player2: { x: 73, y: 45, label: "Attacking Mid" },
        defender: { x: 48, y: 38, label: "Midfielder 1" },
        defender2: { x: 48, y: 62, label: "Midfielder 2" },
        ball: { x: 52, y: 49 },
        targetGate: { x1: 72, y1: 36, x2: 78, y2: 36 },
      },
      {
        phaseName: "Third-Man Release",
        player1: { x: 32, y: 50, label: "Deep Pivot" },
        player2: { x: 80, y: 42, label: "Attacking Mid" },
        defender: { x: 46, y: 40, label: "Midfielder 1" },
        defender2: { x: 46, y: 60, label: "Midfielder 2" },
        ball: { x: 78, y: 42 },
        targetGate: { x1: 72, y1: 36, x2: 78, y2: 36 },
      },
    ],
  },
  {
    id: "weak-foot-mastery",
    slug: "weak-foot",
    title: "Weak-Foot Mastery",
    category: "Technical",
    image: "/images/drills/weak-foot.jpg",
    benefitBadge: "+30% Weak-Foot Accuracy",
    microCues: [
      "Plant standing foot pointed firmly",
      "Strike through true ball center",
      "Follow through toward corner target",
    ],
    duration: 15,
    intensity: "Repetition Quality",
    setup: "Alternating dual rebounder boards requiring non-preferred foot strike on receipt.",
    description: "Overcome asymmetric pitch bias and eliminate predictable defender pressing angles.",
    tags: ["weak foot", "left foot", "right foot", "both feet", "opposite foot", "balance"],
    steps: [
      {
        phaseName: "Lateral Shift to Off-Side",
        player1: { x: 45, y: 55, label: "Striker" },
        player2: { x: 30, y: 30, label: "Feeder" },
        defender: { x: 55, y: 60, label: "Block" },
        ball: { x: 35, y: 35 },
        targetGate: { x1: 85, y1: 45, x2: 85, y2: 55 },
      },
      {
        phaseName: "Firm Standing Foot Plant",
        player1: { x: 52, y: 50, label: "Striker" },
        player2: { x: 30, y: 30, label: "Feeder" },
        defender: { x: 56, y: 58, label: "Block" },
        ball: { x: 50, y: 50 },
        targetGate: { x1: 85, y1: 45, x2: 85, y2: 55 },
      },
      {
        phaseName: "Crisp Weak-Foot Drive",
        player1: { x: 55, y: 48, label: "Striker" },
        player2: { x: 30, y: 30, label: "Feeder" },
        defender: { x: 58, y: 55, label: "Block" },
        ball: { x: 84, y: 50 },
        targetGate: { x1: 85, y1: 45, x2: 85, y2: 55 },
      },
    ],
  },
  {
    id: "press-resistance",
    slug: "press-resistance",
    title: "Press Resistance & Shielding",
    category: "Tactical",
    image: "/images/drills/press-resistance.jpg",
    benefitBadge: "+27% Shielding Retention",
    microCues: [
      "Lower hips to absorb contact",
      "Arm out creates barrier space",
      "Roll defender using opponent momentum",
    ],
    duration: 20,
    intensity: "High Contact",
    setup: "Tight 8x8m square with aggressive back-pressure defender and escape pivots.",
    description: "Protect possession under physical duel pressure and spin into vacated channels.",
    tags: ["press resistance", "shield", "hold up", "losing ball", "pressed behind", "protect"],
    steps: [
      {
        phaseName: "Drop Hips to Absorb Push",
        player1: { x: 50, y: 50, label: "Target" },
        player2: { x: 20, y: 50, label: "Wall Outlet" },
        defender: { x: 54, y: 50, label: "Man-Marker" },
        ball: { x: 47, y: 50 },
        targetGate: { x1: 70, y1: 25, x2: 80, y2: 25 },
        cones: [{ x: 42, y: 42 }, { x: 58, y: 42 }, { x: 42, y: 58 }, { x: 58, y: 58 }],
      },
      {
        phaseName: "Arm Barrier & Body Roll",
        player1: { x: 50, y: 44, label: "Target" },
        player2: { x: 22, y: 50, label: "Wall Outlet" },
        defender: { x: 56, y: 48, label: "Man-Marker" },
        ball: { x: 48, y: 42 },
        targetGate: { x1: 70, y1: 25, x2: 80, y2: 25 },
        cones: [{ x: 42, y: 42 }, { x: 58, y: 42 }, { x: 42, y: 58 }, { x: 58, y: 58 }],
      },
      {
        phaseName: "Break Free to Open Gate",
        player1: { x: 68, y: 30, label: "Target" },
        player2: { x: 25, y: 50, label: "Wall Outlet" },
        defender: { x: 52, y: 46, label: "Man-Marker" },
        ball: { x: 74, y: 26 },
        targetGate: { x1: 70, y1: 25, x2: 80, y2: 25 },
        cones: [{ x: 42, y: 42 }, { x: 58, y: 42 }, { x: 42, y: 58 }, { x: 58, y: 58 }],
      },
    ],
  },
  {
    id: "acceleration",
    slug: "acceleration",
    title: "Explosive Acceleration & Sprint",
    category: "Physical",
    image: "/images/drills/acceleration.jpg",
    benefitBadge: "+19% First-Step Burst",
    microCues: [
      "Drive knees forward with power",
      "Explode forward off forefoot toes",
      "Drop shoulder on rapid deceleration",
    ],
    duration: 15,
    intensity: "Max Aerobic/Sprint Power",
    setup: "10-meter reactive sprint gates activated by visual flag or audio trigger.",
    description: "Maximize initial burst speed over 3-7 meters to win second balls and duel footraces.",
    tags: ["acceleration", "speed", "sprint", "fast", "pace", "quickness", "burst", "slow"],
    steps: [
      {
        phaseName: "Low Athletic Pre-Tension Stance",
        player1: { x: 25, y: 50, label: "Sprinter" },
        defender: { x: 25, y: 35, label: "Chaser" },
        ball: { x: 55, y: 45 },
        targetGate: { x1: 75, y1: 45, x2: 85, y2: 45 },
        cones: [{ x: 35, y: 48 }, { x: 45, y: 48 }],
      },
      {
        phaseName: "Triple-Extension Push-Off",
        player1: { x: 45, y: 47, label: "Sprinter" },
        defender: { x: 38, y: 38, label: "Chaser" },
        ball: { x: 56, y: 45 },
        targetGate: { x1: 75, y1: 45, x2: 85, y2: 45 },
        cones: [{ x: 35, y: 48 }, { x: 45, y: 48 }],
      },
      {
        phaseName: "Loose Ball Retrieval Ahead",
        player1: { x: 70, y: 45, label: "Sprinter" },
        defender: { x: 52, y: 40, label: "Chaser" },
        ball: { x: 78, y: 45 },
        targetGate: { x1: 75, y1: 45, x2: 85, y2: 45 },
        cones: [{ x: 35, y: 48 }, { x: 45, y: 48 }],
      },
    ],
  },
  {
    id: "dribbling-1v1",
    slug: "dribbling-1v1",
    title: "1v1 Dribbling & Feints",
    category: "Technical",
    image: "/images/drills/dribbling-1v1.jpg",
    benefitBadge: "+35% Take-On Success",
    microCues: [
      "Shift weight to drop shoulder",
      "Accelerate diagonally past frozen defender",
      "Cut tightly across chasing path",
    ],
    duration: 20,
    intensity: "Match Duel Intensity",
    setup: "15x10m touchline duel lane with defender recovery boundary.",
    description: "Isolate defenders in wide channels and exploit body feints to unbalance backlines.",
    tags: ["dribble", "dribbling", "1v1", "feint", "take-on", "trick", "skill", "beat defender"],
    steps: [
      {
        phaseName: "Direct Approach at Speed",
        player1: { x: 30, y: 50, label: "Winger" },
        defender: { x: 55, y: 50, label: "Fullback" },
        ball: { x: 35, y: 50 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 20, y: 30 }, { x: 80, y: 30 }, { x: 20, y: 70 }, { x: 80, y: 70 }],
      },
      {
        phaseName: "Step-Over Shoulder Drop",
        player1: { x: 50, y: 54, label: "Winger" },
        defender: { x: 55, y: 52, label: "Fullback" },
        ball: { x: 52, y: 42 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 20, y: 30 }, { x: 80, y: 30 }, { x: 20, y: 70 }, { x: 80, y: 70 }],
      },
      {
        phaseName: "Explosive Diagonal Cut",
        player1: { x: 74, y: 34, label: "Winger" },
        defender: { x: 58, y: 56, label: "Fullback" },
        ball: { x: 82, y: 31 },
        targetGate: { x1: 80, y1: 30, x2: 88, y2: 30 },
        cones: [{ x: 20, y: 30 }, { x: 80, y: 30 }, { x: 20, y: 70 }, { x: 80, y: 70 }],
      },
    ],
  },
  {
    id: "finishing",
    slug: "finishing",
    title: "Clinical Finishing & Composure",
    category: "Finishing",
    image: "/images/drills/finishing.jpg",
    benefitBadge: "+28% Box Conversion Rate",
    microCues: [
      "Lock eyes on keeper positioning",
      "Place ball into side netting",
      "Stay fully composed through contact",
    ],
    duration: 25,
    intensity: "High Precision",
    setup: "Penalty box arc setup with cutback delivery and live goalkeeper challenge.",
    description: "Convert high-xG opportunities through composure, placement, and first-time strikes.",
    tags: ["finishing", "shooting", "goal", "scoring", "shots", "composure", "chance"],
    steps: [
      {
        phaseName: "Peel Off Center-Back Shoulder",
        player1: { x: 65, y: 56, label: "Striker" },
        player2: { x: 82, y: 22, label: "Cutback" },
        defender: { x: 74, y: 58, label: "Defender" },
        ball: { x: 80, y: 24 },
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 }, // Goalmouth
      },
      {
        phaseName: "Blindside Box Run",
        player1: { x: 78, y: 50, label: "Striker" },
        player2: { x: 80, y: 28, label: "Cutback" },
        defender: { x: 77, y: 60, label: "Defender" },
        ball: { x: 76, y: 44 },
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 },
      },
      {
        phaseName: "Side-Foot Corner Placement",
        player1: { x: 84, y: 48, label: "Striker" },
        player2: { x: 80, y: 32, label: "Cutback" },
        defender: { x: 80, y: 60, label: "Defender" },
        ball: { x: 97, y: 46 }, // Inside netting
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 },
      },
    ],
  },
  {
    id: "crossing",
    slug: "crossing",
    title: "Crossing & Final-Third Delivery",
    category: "Technical",
    image: "/images/drills/crossing.jpg",
    benefitBadge: "+25% Crossing Precision",
    microCues: [
      "Shape body before delivery strike",
      "Whip ball between defensive lines",
      "Target corridor of goalkeeper uncertainty",
    ],
    duration: 20,
    intensity: "Tactical Execution",
    setup: "Flank overlap channel with 2 arriving central runners and near/far goal targets.",
    description: "Deliver lethal driven crosses between the 6-yard box and goalkeeper.",
    tags: ["cross", "crossing", "delivery", "wide", "flank", "winger", "overlap", "cutback"],
    steps: [
      {
        phaseName: "Overlap Run to Delivery Pocket",
        player1: { x: 70, y: 20, label: "Fullback" },
        player2: { x: 62, y: 50, label: "Target Man" },
        defender: { x: 66, y: 32, label: "Block" },
        ball: { x: 68, y: 22 },
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 },
      },
      {
        phaseName: "Curling Delivery Strike",
        player1: { x: 76, y: 18, label: "Fullback" },
        player2: { x: 78, y: 48, label: "Target Man" },
        defender: { x: 70, y: 30, label: "Block" },
        ball: { x: 84, y: 34 },
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 },
      },
      {
        phaseName: "Corridor Infiltration Header",
        player1: { x: 78, y: 18, label: "Fullback" },
        player2: { x: 90, y: 50, label: "Target Man" },
        defender: { x: 76, y: 34, label: "Block" },
        ball: { x: 96, y: 49 },
        targetGate: { x1: 96, y1: 44, x2: 96, y2: 56 },
      },
    ],
  },
  {
    id: "defending-1v1",
    slug: "defending-1v1",
    title: "1v1 Defending & Jockeying",
    category: "Defending",
    image: "/images/drills/defending-1v1.jpg",
    benefitBadge: "+31% Defensive Duel Win Rate",
    microCues: [
      "Side-on stance on forefoot balls",
      "Show attacker outside toward touchline",
      "Time tackle on heavy touch",
    ],
    duration: 20,
    intensity: "Duel Agility",
    setup: "1v1 defending channel with touchline guide and rear target gate.",
    description: "Dictate attacker direction, control distance, and dispossess without fouling.",
    tags: ["defending", "tackle", "jockey", "duel", "interception", "contain", "1v1 defending"],
    steps: [
      {
        phaseName: "Fast Close-Down & Braking",
        player1: { x: 50, y: 40, label: "Defender" },
        player2: { x: 30, y: 35, label: "Attacker" },
        ball: { x: 33, y: 35 },
        targetGate: { x1: 65, y1: 20, x2: 75, y2: 20 },
      },
      {
        phaseName: "Side-On Jockey & Channeling",
        player1: { x: 48, y: 36, label: "Defender" },
        player2: { x: 40, y: 32, label: "Attacker" },
        ball: { x: 43, y: 30 },
        targetGate: { x1: 65, y1: 20, x2: 75, y2: 20 },
      },
      {
        phaseName: "Front-Foot Poke Tackle",
        player1: { x: 46, y: 30, label: "Defender" },
        player2: { x: 44, y: 28, label: "Attacker" },
        ball: { x: 58, y: 22 },
        targetGate: { x1: 65, y1: 20, x2: 75, y2: 20 },
      },
    ],
  },
  {
    id: "counter-pressing",
    slug: "counter-pressing",
    title: "6-Second Counter-Pressing",
    category: "Tactical",
    image: "/images/drills/counter-pressing.jpg",
    benefitBadge: "+33% Counter-Press Turnovers",
    microCues: [
      "Sprint first step on turnover",
      "Suffocate nearest backward passing lane",
      "Hunt ball in aggressive pack",
    ],
    duration: 25,
    intensity: "Max Aerobic Repeat",
    setup: "4v4+3 transition rondo with instantaneous switch whistle.",
    description: "Apply immediate Rangnick 6-second vertical hunting on immediate loss of possession.",
    tags: ["counter-press", "gegenpress", "press", "turnover", "recovery", "rangnick", "hunt"],
    steps: [
      {
        phaseName: "Turnover Reaction Trigger",
        player1: { x: 52, y: 46, label: "Presser 1" },
        player2: { x: 44, y: 60, label: "Presser 2" },
        defender: { x: 50, y: 50, label: "Ball Carrier" },
        ball: { x: 51, y: 50 },
        cones: [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 30, y: 70 }, { x: 70, y: 70 }],
      },
      {
        phaseName: "Suffocating Triangle Trap",
        player1: { x: 51, y: 48, label: "Presser 1" },
        player2: { x: 47, y: 54, label: "Presser 2" },
        defender: { x: 50, y: 50, label: "Ball Carrier" },
        ball: { x: 50, y: 49 },
        cones: [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 30, y: 70 }, { x: 70, y: 70 }],
      },
      {
        phaseName: "Ball Dispossession & Counter-Break",
        player1: { x: 50, y: 49, label: "Presser 1" },
        player2: { x: 58, y: 40, label: "Runner" },
        defender: { x: 46, y: 52, label: "Ball Carrier" },
        ball: { x: 62, y: 38 },
        cones: [{ x: 30, y: 30 }, { x: 70, y: 30 }, { x: 30, y: 70 }, { x: 70, y: 70 }],
      },
    ],
  },
  {
    id: "stamina-recovery",
    slug: "stamina-recovery",
    title: "Stamina & High-Intensity Recovery",
    category: "Physical",
    image: "/images/drills/stamina-recovery.jpg",
    benefitBadge: "+26% High-Speed Distance",
    microCues: [
      "Controlled diaphragmatic deep nasal breathing",
      "Sprint recovery at top velocity",
      "Maintain rigid compact defensive shape",
    ],
    duration: 25,
    intensity: "Peak Endurance",
    setup: "Box-to-box intermittent shuttle intervals with tactical shape reset.",
    description: "Sustain high-speed running volumes into minute 85+ without tactical breakdown.",
    tags: ["stamina", "fitness", "tired", "endurance", "recovery", "running", "fatigue"],
    steps: [
      {
        phaseName: "High-Intensity Recovery Sprint",
        player1: { x: 75, y: 30, label: "Midfielder" },
        defender: { x: 60, y: 48, label: "Attacker" },
        ball: { x: 55, y: 50 },
        targetGate: { x1: 25, y1: 45, x2: 25, y2: 55 },
      },
      {
        phaseName: "Defensive Transition Tracking",
        player1: { x: 50, y: 40, label: "Midfielder" },
        defender: { x: 45, y: 48, label: "Attacker" },
        ball: { x: 42, y: 50 },
        targetGate: { x1: 25, y1: 45, x2: 25, y2: 55 },
      },
      {
        phaseName: "Compact Restructure & Breathing Reset",
        player1: { x: 35, y: 48, label: "Midfielder" },
        defender: { x: 38, y: 52, label: "Attacker" },
        ball: { x: 34, y: 50 },
        targetGate: { x1: 25, y1: 45, x2: 25, y2: 55 },
      },
    ],
  },
];

/**
 * Intelligent keyword matcher that links any custom player weakness or symptom
 * (e.g. "losing ball when pressed from behind") to the optimal drill.
 */
export function findBestDrill(customWeakness: string): DrillDefinition {
  if (!customWeakness || typeof customWeakness !== "string") {
    return DRILLS_CATALOG[0];
  }

  const query = customWeakness.toLowerCase().trim();

  // 1. Direct tag matching
  let bestDrill: DrillDefinition | null = null;
  let maxScore = 0;

  for (const drill of DRILLS_CATALOG) {
    let score = 0;
    if (query.includes(drill.slug) || query.includes(drill.title.toLowerCase())) {
      score += 10;
    }
    for (const tag of drill.tags) {
      if (query.includes(tag)) {
        score += 3;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestDrill = drill;
    }
  }

  if (bestDrill && maxScore > 0) {
    return bestDrill;
  }

  // 2. Semantic fallback heuristics
  if (query.includes("press") || query.includes("behind") || query.includes("shield") || query.includes("physical")) {
    return DRILLS_CATALOG.find((d) => d.id === "press-resistance") || DRILLS_CATALOG[4];
  }
  if (query.includes("look") || query.includes("scan") || query.includes("turn") || query.includes("head") || query.includes("surroundings")) {
    return DRILLS_CATALOG.find((d) => d.id === "scanning-vision") || DRILLS_CATALOG[1];
  }
  if (query.includes("pass") || query.includes("through") || query.includes("forward") || query.includes("giveaway")) {
    return DRILLS_CATALOG.find((d) => d.id === "line-breaking-pass") || DRILLS_CATALOG[2];
  }
  if (query.includes("foot") || query.includes("weak") || query.includes("left") || query.includes("right")) {
    return DRILLS_CATALOG.find((d) => d.id === "weak-foot-mastery") || DRILLS_CATALOG[3];
  }
  if (query.includes("speed") || query.includes("slow") || query.includes("sprint") || query.includes("first step") || query.includes("burst")) {
    return DRILLS_CATALOG.find((d) => d.id === "acceleration") || DRILLS_CATALOG[5];
  }
  if (query.includes("dribble") || query.includes("1v1") || query.includes("take on") || query.includes("skill") || query.includes("feint")) {
    return DRILLS_CATALOG.find((d) => d.id === "dribbling-1v1") || DRILLS_CATALOG[6];
  }
  if (query.includes("shoot") || query.includes("finish") || query.includes("goal") || query.includes("box") || query.includes("miss")) {
    return DRILLS_CATALOG.find((d) => d.id === "finishing") || DRILLS_CATALOG[7];
  }
  if (query.includes("cross") || query.includes("wing") || query.includes("flank") || query.includes("delivery")) {
    return DRILLS_CATALOG.find((d) => d.id === "crossing") || DRILLS_CATALOG[8];
  }
  if (query.includes("tackle") || query.includes("defend") || query.includes("jockey") || query.includes("contain")) {
    return DRILLS_CATALOG.find((d) => d.id === "defending-1v1") || DRILLS_CATALOG[9];
  }
  if (query.includes("counter") || query.includes("hunt") || query.includes("rangnick") || query.includes("transition")) {
    return DRILLS_CATALOG.find((d) => d.id === "counter-pressing") || DRILLS_CATALOG[10];
  }
  if (query.includes("tired") || query.includes("stamina") || query.includes("run") || query.includes("fitness") || query.includes("fatigue")) {
    return DRILLS_CATALOG.find((d) => d.id === "stamina-recovery") || DRILLS_CATALOG[11];
  }

  // Default to First Touch & Close Control
  return DRILLS_CATALOG[0];
}
