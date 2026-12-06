/**
 * Kill-switch flag for the "Others" Topic Browser.
 * When false, tapping "Others" opens the previous direct AI coach panel.
 */
export const TOPIC_BROWSER_ENABLED = true;

export type OthersMode = "browser" | "coach";

export function chooseOthersMode(
  enabled: boolean = TOPIC_BROWSER_ENABLED
): OthersMode {
  return enabled ? "browser" : "coach";
}
