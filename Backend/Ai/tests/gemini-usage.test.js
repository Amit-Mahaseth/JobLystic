import assert from "node:assert/strict";
import { mock, test } from "node:test";

process.env.NODE_ENV = "test";

const usageRecords = [];
const GeminiUsageModel = {
  db: { readyState: 1 },
  create(record) {
    usageRecords.push(record);
    return Promise.resolve(record);
  },
};

mock.module("../src/models/GeminiUsage.model.js", {
  exports: { default: GeminiUsageModel },
});

const { generateGeminiContent } = await import("../src/services/GeminiRequest.js");

test("records successful Gemini token usage without storing request contents", async () => {
  usageRecords.length = 0;
  const response = { text: "ok", usageMetadata: {
    promptTokenCount: 12,
    candidatesTokenCount: 8,
    totalTokenCount: 20,
  } };

  await generateGeminiContent(
    { models: { generateContent: async () => response } },
    { model: "test-model", contents: `success-${Date.now()}` },
    "resume_analysis",
  );

  assert.equal(usageRecords.length, 1);
  assert.deepEqual(usageRecords[0], {
    feature: "resume_analysis",
    model: "test-model",
    status: "success",
    inputTokens: 12,
    outputTokens: 8,
    totalTokens: 20,
    durationMs: usageRecords[0].durationMs,
    providerAttempts: 1,
  });
  assert.ok(usageRecords[0].durationMs >= 0);
  assert.equal("contents" in usageRecords[0], false);
});

test("keeps legacy calls working and defaults missing token metadata to zero", async () => {
  usageRecords.length = 0;

  await generateGeminiContent(
    { models: { generateContent: async () => ({ text: "ok" }) } },
    { model: "test-model", contents: `legacy-${Date.now()}` },
  );

  assert.equal(usageRecords.length, 1);
  assert.equal(usageRecords[0].feature, "other");
  assert.equal(usageRecords[0].inputTokens, 0);
  assert.equal(usageRecords[0].outputTokens, 0);
  assert.equal(usageRecords[0].totalTokens, 0);
});

test("records failed Gemini requests and keeps logging errors separate", async () => {
  usageRecords.length = 0;
  await assert.rejects(
    generateGeminiContent(
      { models: { generateContent: async () => {
        throw new Error("provider failure with private request details");
      } } },
      { model: "test-model", contents: `failure-${Date.now()}` },
      "interview_report",
    ),
    /provider failure/,
  );

  assert.equal(usageRecords.length, 1);
  assert.equal(usageRecords[0].status, "failed");
  assert.equal(usageRecords[0].feature, "interview_report");
  assert.equal(usageRecords[0].errorMessage, "Gemini request failed");
  assert.equal(usageRecords[0].errorType, "ERROR");
  assert.equal(usageRecords[0].providerAttempts, 1);
  assert.equal(usageRecords[0].inputTokens, 0);

  const originalWarn = console.warn;
  console.warn = () => {};
  GeminiUsageModel.create = () => Promise.reject(new Error("database unavailable"));
  try {
    const response = await generateGeminiContent(
      { models: { generateContent: async () => ({ text: "still works" }) } },
      { model: "test-model", contents: `logging-failure-${Date.now()}` },
    );
    assert.equal(response.text, "still works");
  } finally {
    console.warn = originalWarn;
    GeminiUsageModel.create = (record) => {
      usageRecords.push(record);
      return Promise.resolve(record);
    };
  }
});

test("records provider token metadata available on a failed request", async () => {
  usageRecords.length = 0;
  const providerError = new Error("request rejected");
  providerError.code = "INVALID_ARGUMENT";
  providerError.usageMetadata = {
    promptTokenCount: 17,
    candidatesTokenCount: 0,
    totalTokenCount: 17,
  };

  await assert.rejects(
    generateGeminiContent(
      { models: { generateContent: async () => { throw providerError; } } },
      { model: "test-model", contents: `failed-usage-${Date.now()}` },
      "project_analysis",
    ),
    /request rejected/,
  );

  assert.equal(usageRecords.length, 1);
  assert.equal(usageRecords[0].inputTokens, 17);
  assert.equal(usageRecords[0].outputTokens, 0);
  assert.equal(usageRecords[0].totalTokens, 17);
  assert.equal(usageRecords[0].errorType, "INVALID_ARGUMENT");
});