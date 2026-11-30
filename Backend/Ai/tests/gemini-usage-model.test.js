import assert from "node:assert/strict";
import { test } from "node:test";
import GeminiUsageModel from "../src/models/GeminiUsage.model.js";

test("usage records use the isolated test collection and requested fields", async () => {
  assert.equal(GeminiUsageModel.collection.collectionName, "geminiusages_test");

  const schemaFields = Object.keys(GeminiUsageModel.schema.paths)
    .filter((field) => field !== "_id");
  assert.deepEqual(schemaFields, [
    "feature",
    "model",
    "status",
    "inputTokens",
    "outputTokens",
    "totalTokens",
    "durationMs",
    "providerAttempts",
    "errorType",
    "errorMessage",
    "createdAt",
  ]);

  const record = new GeminiUsageModel({
    feature: "project_analysis",
    model: "test-model",
    status: "success",
    durationMs: 42,
  });
  await record.validate();
  assert.equal(record.inputTokens, 0);
  assert.equal(record.outputTokens, 0);
  assert.equal(record.totalTokens, 0);
  assert.equal(record.providerAttempts, 0);
  assert.ok(record.createdAt instanceof Date);
});