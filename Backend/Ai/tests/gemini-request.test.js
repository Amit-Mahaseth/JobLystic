import assert from "node:assert/strict";
import { test } from "node:test";
process.env.GEMINI_INPUT_TOKENS_PER_MINUTE = "100000";
process.env.GEMINI_REQUESTS_PER_MINUTE = "100";

const {
  generateGeminiContent,
  getGeminiQuotaResponse,
  getGeminiInputBudgetResponse,
  getGeminiServiceUnavailableResponse,
  getGeminiNetworkResponse,
} = await import("../src/services/GeminiRequest.js");

function createClient(generateContent) {
  return {
    models: { generateContent },
  };
}

async function waitForQuotaCooldown() {
  await new Promise((resolve) => setTimeout(resolve, 2_100));
}

test("coalesces identical concurrent Gemini requests", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { text: "shared response" };
  });
  const request = {
    model: "test-model",
    contents: `dedupe-${Date.now()}`,
  };

  const [first, second] = await Promise.all([
    generateGeminiContent(ai, request),
    generateGeminiContent(ai, request),
  ]);

  assert.equal(callCount, 1);
  assert.equal(first, second);
  assert.equal(first.text, "shared response");
});

test("runs distinct Gemini requests concurrently within the configured limit", async () => {
  let activeRequests = 0;
  let peakRequests = 0;
  const ai = createClient(async ({ contents }) => {
    activeRequests += 1;
    peakRequests = Math.max(peakRequests, activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 10));
    activeRequests -= 1;
    return { text: contents };
  });

  await Promise.all(
    Array.from({ length: 5 }, (_, index) =>
      generateGeminiContent(ai, {
        model: "test-model",
        contents: `parallel-${index}-${Date.now()}`,
      })
    )
  );

  assert.equal(peakRequests, 3);
});

test("rejects inputs that exceed the configured per-minute input budget", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    return { text: "unexpected" };
  });

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "oversized-test-model",
      contents: "x".repeat(400_004),
    }),
    (error) => {
      assert.equal(getGeminiInputBudgetResponse(error).status, 413);
      assert.equal(error.code, "GEMINI_INPUT_BUDGET_EXCEEDED");
      return true;
    },
  );
  assert.equal(callCount, 0);
});

test("bounds quota retries and exposes a 429 response", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    const error = new Error("RESOURCE_EXHAUSTED");
    error.status = 429;
    throw error;
  });

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `quota-${Date.now()}`,
    }),
    (error) => {
      assert.equal(callCount, 3);
      const response = getGeminiQuotaResponse(error);
      assert.equal(response.status, 429);
      assert.equal(
        response.body.msg,
        "Gemini API quota is temporarily exhausted. Please retry later.",
      );
      assert.equal(response.body.code, "GEMINI_QUOTA_EXHAUSTED");
      assert.ok(response.body.retryAfterSeconds >= 1);
      assert.ok(response.body.retryAfterSeconds <= 2);
      return true;
    }
  );
});

test("retries Gemini 503 responses and recovers", async () => {
  await waitForQuotaCooldown();
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    if (callCount === 1) {
      throw new Error(JSON.stringify({
        error: {
          code: 503,
          message: "This model is currently experiencing high demand.",
          status: "UNAVAILABLE",
        },
      }));
    }
    return { text: "resume response" };
  });

  const response = await generateGeminiContent(ai, {
    model: "test-model",
    contents: `unavailable-retry-${Date.now()}`,
  });

  assert.equal(callCount, 2);
  assert.equal(response.text, "resume response");
});

test("bounds Gemini 503 retries and returns a service-unavailable response", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    const error = new Error("model temporarily unavailable");
    error.status = 503;
    throw error;
  });

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `unavailable-exhausted-${Date.now()}`,
    }),
    (error) => {
      assert.equal(callCount, 3);
      const response = getGeminiServiceUnavailableResponse(error);
      assert.equal(response.status, 503);
      assert.equal(response.body.code, "GEMINI_SERVICE_UNAVAILABLE");
      assert.ok(response.body.retryAfterSeconds >= 1);
      assert.ok(response.body.retryAfterSeconds <= 2);
      return true;
    }
  );
});

test("retries socket hang up and exposes a safe network error when exhausted", async () => {
  let callCount = 0;
  const recoveringClient = createClient(async () => {
    callCount += 1;
    if (callCount === 1) {
      const error = new Error("socket hang up");
      error.code = "ECONNRESET";
      throw error;
    }
    return { text: "recovered" };
  });

  const response = await generateGeminiContent(recoveringClient, {
    model: "test-model",
    contents: `socket-retry-${Date.now()}`,
  });
  assert.equal(response.text, "recovered");
  assert.equal(callCount, 2);

  const failingClient = createClient(async () => {
    const error = new Error("socket hang up");
    error.code = "ECONNRESET";
    throw error;
  });
  await assert.rejects(
    generateGeminiContent(failingClient, {
      model: "test-model",
      contents: `socket-failure-${Date.now()}`,
    }),
    (error) => {
      assert.deepEqual(getGeminiNetworkResponse(error), {
        status: 502,
        body: {
          msg: "The Gemini connection was closed unexpectedly.",
          error: "The Gemini connection was closed unexpectedly.",
          code: "GEMINI_SOCKET_HANG_UP",
        },
      });
      return true;
    }
  );
});

test("returns Gemini timeouts without repeating a long timed-out request", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    const error = new Error("request timed out");
    error.code = "ETIMEDOUT";
    throw error;
  });

  await assert.rejects(
    generateGeminiContent(ai, {
      model: "test-model",
      contents: `timeout-${Date.now()}`,
    }),
    (error) => {
      assert.equal(callCount, 1);
      assert.equal(getGeminiNetworkResponse(error).body.code, "GEMINI_NETWORK_ERROR");
      return true;
    }
  );
});

test("accounts for retry attempts without unnecessary budget waiting", async () => {
  let callCount = 0;
  const ai = createClient(async () => {
    callCount += 1;
    if (callCount === 1) {
      const error = new Error("model temporarily unavailable");
      error.status = 503;
      throw error;
    }
    return { text: "retried without waiting for another token window" };
  });

  const startedAt = Date.now();
  const response = await generateGeminiContent(ai, {
    model: "test-model",
    contents: "x".repeat(1_600),
  });

  assert.equal(callCount, 2);
  assert.equal(response.text, "retried without waiting for another token window");
  assert.ok(Date.now() - startedAt < 3_000);
});
