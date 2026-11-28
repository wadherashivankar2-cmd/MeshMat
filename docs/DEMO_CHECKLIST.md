# MeshMat Pre-Demo Checklist

## 1. Environment & Browser Setup
- [ ] **Kill Stray Servers:** Stop any leftover local `next` / `uvicorn` / `node` dev servers before testing or presenting.
- [ ] **Fresh Browser Profile:** Open a clean Chrome/Edge profile (no extensions, no cached dev service workers, no saved passwords).
- [ ] **Clear Storage:** Open DevTools Console on the target origin and run:
  ```js
  localStorage.clear();
  sessionStorage.clear();
  ```
- [ ] **Screen Resolution:** Set display to `1366×768` or `1920×1080` at `100%` OS scaling so pitch markings, HUD pills, and modals fit cleanly without clipping.
- [ ] **Laptop Battery & Power:** Plug in the laptop charger and confirm battery is `>80%` with power-saver mode disabled.
- [ ] **Phone Battery & Brightness:** Charge the backup/mobile demo phone (`>80%`) and set screen brightness high (`>=80%`) with auto-lock disabled.

## 2. Deployed URL & Dry Run
- [ ] **Test `?demo=1` on Deployed URL:** Navigate to `<DEPLOYED_URL>/simulate?demo=1` and confirm it loads cleanly.
- [ ] **Verify Demo Mode:** Confirm the **Demo mode** badge and **Reset demo** button are visible, with `Pep Guardiola`, `Balanced`, `Normal`, `Professional`, and `4-4-2 Mid-Block` active.
- [ ] **Run Demo Path Once:**
  1. Click the **Angelo Stiller (#6) -> Edinson Cavani (#9)** passing lane (`70%`, `Fair`).
  2. Click **Shoot** (`26%`) and confirm **GOAL** appears (`Own 1 - 0 Opp`).
  3. Click **Reset demo** and confirm score resets to `0 - 0` and the initial lane reappears.
  4. Check `/squad` and `/training` load with zero console errors.

## 3. Fallbacks & Backup
- [ ] **Offline Fallback:** Confirm `/simulate?demo=1` works even if the backend API is unreachable (the Seed XI and TypeScript engine run 100% client-side).
- [ ] **Backup Video:** Record a clean 3-minute screen capture of the full `DEMO_SCRIPT.md` walkthrough before going on stage, and keep it open in a media player window.

## 4. Legal / IP Note (Seed XI)
- **Important:** The Seed XI (`SAMPLE_NEUTRAL_XI`) and manager presets currently use **real player/manager names and photos**. This is acceptable **only for the hackathon demo** and represents a right-of-publicity / image-rights legal risk for commercial launch. Replace with fictionalized names and generated/licensed avatars before any public or commercial release.
