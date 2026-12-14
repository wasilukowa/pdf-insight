import { describe, expect, it } from "vitest";
import {
  BUDGET_EXCEEDED_MESSAGE,
  describeAnalysisError,
  InvalidAiOutputError,
  isBudgetExceeded,
} from "./aiErrors.js";

// Tak wygląda błąd bramki: zwykły Error z polem statusCode.
const gatewayError = (statusCode: number) => Object.assign(new Error("gateway"), { statusCode });

describe("isBudgetExceeded", () => {
  it("detects HTTP 402 from AI Gateway", () => {
    expect(isBudgetExceeded(gatewayError(402))).toBe(true);
  });

  it("finds 402 inside wrapped errors (cause, RetryError)", () => {
    expect(isBudgetExceeded(new Error("outer", { cause: gatewayError(402) }))).toBe(true);
    expect(isBudgetExceeded({ lastError: gatewayError(402), errors: [] })).toBe(true);
    expect(isBudgetExceeded({ errors: [gatewayError(500), gatewayError(402)] })).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isBudgetExceeded(gatewayError(429))).toBe(false);
    expect(isBudgetExceeded(gatewayError(500))).toBe(false);
    expect(isBudgetExceeded(new Error("network"))).toBe(false);
    expect(isBudgetExceeded(null)).toBe(false);
  });
});

describe("describeAnalysisError", () => {
  it("explains an exhausted budget and marks it with a code", () => {
    expect(describeAnalysisError(gatewayError(402))).toEqual({
      status: 503,
      body: { error: BUDGET_EXCEEDED_MESSAGE, code: "budget_exceeded" },
    });
  });

  it("maps the remaining errors to Polish messages without details", () => {
    expect(describeAnalysisError(new InvalidAiOutputError("x")).status).toBe(502);
    expect(describeAnalysisError(new DOMException("t", "TimeoutError")).status).toBe(504);
    const generic = describeAnalysisError(new Error("secret internal detail"));
    expect(generic.status).toBe(502);
    expect(JSON.stringify(generic.body)).not.toContain("secret");
  });
});
