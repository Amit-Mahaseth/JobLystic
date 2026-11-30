import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGeminiContent } from "../src/services/GeminiRequest.js";

test("queued requests do not reach Gemini after another request starts quota cooldown", async () => {
  let callCount = 0;
  let releaseActiveRequests;
  const activeRequests = new Promise((resolve) => {
    releaseActiveRequests = resolve;
  });

  const ai = {
    models: {
      generateContent: async () => {
        callCount += 1;
        if (callCount === 1) {
          const error = new Error("RESOURCE_EXHAUSTED");
          error.status = 429;
          error.headers = { "retry-after": "43" };
          throw error;
        }

        if (callCount <= 3) {
          await activeRequests;
          return { text: "ok" };
        }

        return { text: "unexpected extra Gemini request" };
      },
    },
  };

  const requests = Array.from({ length: 4 }, (_, index) =>
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `queued-quota-cooldown-${Date.now()}-${index}`,
    }),
  );

  await assert.rejects(requests[0], { code: "GEMINI_QUOTA_EXHAUSTED" });
  assert.equal(callCount, 3);

  releaseActiveRequests();
  const results = await Promise.allSettled(requests);

  assert.equal(callCount, 3);
  assert.equal(results[3].status, "rejected");
  assert.equal(results[3].reason.code, "GEMINI_QUOTA_COOLDOWN");
});
