import assert from "node:assert/strict";
import { mock, test } from "node:test";

const calls = { contentOptions: null, geminiRequest: null, geminiFeature: null };
const generatedPdf = Buffer.from("%PDF-test");
const page = {
  setContent: async (_html, options) => {
    calls.contentOptions = options;
  },
  emulateMediaType: async () => {},
  pdf: async () => generatedPdf,
};

mock.module("../src/services/GeminiClient.js", {
  exports: { default: () => ({}) },
});
mock.module("../src/services/GeminiRequest.js", {
  exports: {
    generateGeminiContent: async (_ai, request, feature) => {
      calls.geminiRequest = request;
      calls.geminiFeature = feature;
      return {
        text: JSON.stringify({ html: "<html><body>Resume</body></html>" }),
      };
    },
  },
});
mock.module("puppeteer", {
  exports: {
    default: {
      launch: async () => ({
        newPage: async () => page,
        close: async () => {},
      }),
    },
  },
});

const { generateResumePdf } = await import(
  "../src/services/AiResume/GenerateResumePdf.Service.js"
);

test("allows two minutes for generated resume HTML to load in Puppeteer", async () => {
  const result = await generateResumePdf({
    resume: "Candidate resume",
    extractedLinks: [],
    SelfDescription: "",
    jobDescription: "",
    targetRole: "Engineer",
    companyResearch: {},
  });

  assert.equal(calls.contentOptions.timeout, 120_000);
  assert.equal(calls.geminiFeature, "resume_generation");
  assert.match(calls.geminiRequest.contents, /ORIGINAL RESUME TEXT:\nCandidate resume/);
  assert.match(calls.geminiRequest.contents, /TARGET ROLE:\nEngineer/);
  assert.match(calls.geminiRequest.contents, /Return only valid JSON/);
  assert.equal(result, generatedPdf);
});
