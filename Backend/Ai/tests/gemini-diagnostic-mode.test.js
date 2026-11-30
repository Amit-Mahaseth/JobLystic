import assert from "node:assert/strict";
import { test } from "node:test";

process.env.NODE_ENV = "development";
process.env.GEMINI_INPUT_TOKENS_PER_MINUTE = "100";
process.env.GEMINI_DIAGNOSTIC_MODE = "false";

const {
  generateGeminiContent,
  throwIfGeminiQuotaCooldownActive,
} = await import("../src/services/GeminiRequest.js");

test("development diagnostic mode skips local waits and retries for resume requests", async () => {
  let callCount = 0;
  const ai = {
    models: {
      generateContent: async () => {
        callCount += 1;
        const error = new Error("RESOURCE_EXHAUSTED");
        error.status = 429;
        error.headers = { "retry-after": "43" };
        throw error;
      },
    },
  };

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `diagnostic-seed-${Date.now()}`,
    }, "resume_generation"),
    { code: "GEMINI_QUOTA_EXHAUSTED" },
  );
  assert.equal(callCount, 1);

  process.env.GEMINI_DIAGNOSTIC_MODE = "true";
  const startedAt = Date.now();

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `diagnostic-followup-${Date.now()}`,
    }, "company_research"),
    (error) => {
      assert.equal(error.code, "GEMINI_QUOTA_EXHAUSTED");
      assert.equal(error.retryAfterSeconds, 43);
      return true;
    },
  );

  assert.doesNotThrow(() =>
    throwIfGeminiQuotaCooldownActive("company_research")
  );
  assert.equal(callCount, 2);
  assert.ok(Date.now() - startedAt < 500);

  process.env.NODE_ENV = "production";
  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `diagnostic-production-${Date.now()}`,
    }, "company_research"),
    { code: "GEMINI_QUOTA_COOLDOWN" },
  );
  assert.equal(callCount, 2);
});
