import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "20s", target: 10 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:healthz}": ["p(95)<500"],
    "http_req_duration{endpoint:simulate}": ["p(95)<1200"],
  },
};

const SIMULATE_PAYLOAD = JSON.stringify({
  mode: "open_play",
  style: "tiki_taka",
  opponentShape: "4_4_2",
  setPieceZone: "midfield",
  setPieceType: "direct",
});

export default function () {
  const hz = http.get(`${BASE_URL}/healthz`, {
    tags: { endpoint: "healthz" },
  });
  check(hz, {
    "healthz status 200": (r) => r.status === 200,
  });

  const rz = http.get(`${BASE_URL}/readyz`, {
    tags: { endpoint: "readyz" },
  });
  check(rz, {
    "readyz status 200": (r) => r.status === 200,
  });

  const sim = http.post(`${BASE_URL}/api/simulate`, SIMULATE_PAYLOAD, {
    headers: { "Content-Type": "application/json" },
    tags: { endpoint: "simulate" },
  });
  check(sim, {
    "simulate status 200": (r) => r.status === 200,
    "simulate body ok": (r) => r.json("status") === "ok",
  });

  sleep(1);
}
