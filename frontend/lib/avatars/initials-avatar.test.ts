import { describe, it, expect } from "vitest";
import { isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";

describe("isGeneratedAvatarUrl", () => {
  it("treats empty, null, and undefined as generated", () => {
    expect(isGeneratedAvatarUrl(undefined)).toBe(true);
    expect(isGeneratedAvatarUrl(null)).toBe(true);
    expect(isGeneratedAvatarUrl("")).toBe(true);
    expect(isGeneratedAvatarUrl("   ")).toBe(true);
  });

  it("treats /images/*.jpg and /images/*.webp variants as generated", () => {
    expect(isGeneratedAvatarUrl("/images/jaap-stam.jpg")).toBe(true);
    expect(isGeneratedAvatarUrl("/images/lev-yashin.webp")).toBe(true);
    expect(isGeneratedAvatarUrl("/images/lev yashin.jpg")).toBe(true);
    expect(isGeneratedAvatarUrl("/IMAGES/JAAP-STAM.JPG")).toBe(true);
    expect(isGeneratedAvatarUrl("/IMAGES/PITCH-BG.WEBP?v=2")).toBe(true);
    expect(isGeneratedAvatarUrl("/images/jaap-stam.jpg?cache=bust#top")).toBe(true);
    expect(isGeneratedAvatarUrl("  /images/carlos-alberto.jpg  ")).toBe(true);
  });

  it("does not treat /images/statsbomb-logo.png as generated", () => {
    expect(isGeneratedAvatarUrl("/images/statsbomb-logo.png")).toBe(false);
    expect(isGeneratedAvatarUrl("/images/statsbomb-logo.png?v=1")).toBe(false);
    expect(isGeneratedAvatarUrl("/IMAGES/STATSBOMB-LOGO.PNG")).toBe(false);
  });

  it("does not treat uploaded data URLs or external URLs as generated", () => {
    expect(isGeneratedAvatarUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(false);
    expect(isGeneratedAvatarUrl("https://example.com/avatar.jpg")).toBe(false);
  });
});
