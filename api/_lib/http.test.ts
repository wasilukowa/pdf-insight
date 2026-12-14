import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  corsHeaders,
  isAllowedOrigin,
  isRateLimited,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  resetRateLimit,
} from "./http.js";

describe("CORS", () => {
  beforeEach(() => {
    process.env.ALLOWED_ORIGINS = "https://wasilukowa.github.io";
  });
  afterEach(() => {
    delete process.env.ALLOWED_ORIGINS;
  });

  it("allows only the demo domain", () => {
    expect(isAllowedOrigin("https://wasilukowa.github.io")).toBe(true);
    expect(isAllowedOrigin("https://evil.example")).toBe(false);
    expect(isAllowedOrigin(null)).toBe(false);
  });

  it("does not send Access-Control-Allow-Origin to other domains", () => {
    expect(corsHeaders("https://evil.example")).not.toHaveProperty("Access-Control-Allow-Origin");
    expect(corsHeaders("https://wasilukowa.github.io")["Access-Control-Allow-Origin"]).toBe(
      "https://wasilukowa.github.io",
    );
  });
});

describe("isRateLimited", () => {
  beforeEach(() => resetRateLimit());

  it("blocks a client after the limit and lets it in again after the window", () => {
    const start = 1_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      expect(isRateLimited("1.2.3.4", start + i)).toBe(false);
    }
    expect(isRateLimited("1.2.3.4", start + 10)).toBe(true);
    expect(isRateLimited("5.6.7.8", start + 10)).toBe(false);
    expect(isRateLimited("1.2.3.4", start + RATE_LIMIT_WINDOW_MS + 10)).toBe(false);
  });
});
