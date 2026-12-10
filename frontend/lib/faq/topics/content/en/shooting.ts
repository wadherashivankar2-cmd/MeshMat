import { TOPIC_REVIEW_STATUS, type TopicEntry } from "../../schema";

export const entries: TopicEntry[] = [
  {
    id: "shooting-keep-shots-low",
    topicId: "shooting",
    question: "How do you keep a hard shot low on target?",
    answer:
      "Keep your chest and knee directly over the ball as your laces strike through its center. Plant your non-kicking foot beside the ball, not behind it. Leaning back lifts the strike over the crossbar. Follow through low toward the bottom corner.",
    tags: ["shooting", "finish", "power", "technique"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-placed-or-power",
    topicId: "shooting",
    question: "When should you place a shot instead of striking hard?",
    answer:
      "Place the ball with the inside of your foot when you have time inside the penalty box. Corners beat goalkeepers more reliably than raw power from close range. Use laces from outside the box when defenders close down your lane. Composure creates clean finishes.",
    tags: ["shooting", "finesse", "placement", "finish"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-one-on-one-keeper",
    topicId: "shooting",
    question: "How do you finish a one-on-one against the keeper?",
    answer:
      "Take a quick final glance at the goalkeeper before your penultimate touch, then keep eyes on the ball. Wait for the keeper to commit their weight before choosing a side. Slide a low finish past their outstretched boot or round them cleanly. Stay calm under pressure.",
    tags: ["shooting", "1v1", "goalkeeper", "composure"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-across-goalkeeper",
    topicId: "shooting",
    question: "Why shoot across the goalkeeper from an angle?",
    answer:
      "Goalkeepers guard their near post first, leaving the far side open across goal. Driving a low shot toward the far post forces the keeper to dive at full stretch. Even a parry often drops to your teammate at the back post. Always aim across the body.",
    tags: ["shooting", "angle", "far post", "finish"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-first-time-finish",
    topicId: "shooting",
    question: "When should you shoot first time inside the box?",
    answer:
      "Strike first time on cutbacks and loose rebounds before defenders recover their shape. Taking an extra touch inside a crowded box gives blockers time to close the angle. Lock your ankle firmly and meet the pass smoothly. Direct contact catches goalkeepers off balance.",
    tags: ["shooting", "first time", "box", "quick"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-rebound-follow-up",
    topicId: "shooting",
    question: "Why follow every shot into the penalty area?",
    answer:
      "Goalkeepers frequently parry hard low drives back into central danger zones. Sprint toward the six-yard box as soon as a teammate winds up to strike. Stay onside behind the ball line until the shot leaves their boot. Tap-ins reward alert forwards.",
    tags: ["shooting", "rebound", "box", "alert"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
  {
    id: "shooting-half-volley-timing",
    topicId: "shooting",
    question: "How do you strike a clean half-volley after a bounce?",
    answer:
      "Time your swing so your laces meet the ball right as it lifts off the grass. Keep your head still and watch the ball onto your instep. Avoid swinging wildly from the hip. Controlled contact keeps the drive flat and accurate.",
    tags: ["shooting", "volley", "technique", "timing"],
    reviewStatus: TOPIC_REVIEW_STATUS,
  },
];
