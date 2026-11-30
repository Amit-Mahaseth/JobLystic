import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateGeminiContent,
  getGeminiQuotaResponse,
} from "../src/services/GeminiRequest.js";

test("honors provider Retry-After and blocks repeated Gemini calls during cooldown", async () => {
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
      contents: `quota-cooldown-${Date.now()}`,
    }),
    (error) => {
      assert.equal(getGeminiQuotaResponse(error).body.retryAfterSeconds, 43);
      return true;
    },
  );

  const startedAt = Date.now();
  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `quota-cooldown-followup-${Date.now()}`,
    }),
    (error) => {
      assert.equal(error.code, "GEMINI_QUOTA_COOLDOWN");
      assert.ok(error.retryAfterSeconds >= 1);
      assert.match(error.message, /cooldown is active/i);
      assert.match(
        getGeminiQuotaResponse(error).body.msg,
        /quota cooldown is active/i,
      );
      return true;
    },
  );

  assert.equal(callCount, 1);
  assert.ok(Date.now() - startedAt < 100);
});
