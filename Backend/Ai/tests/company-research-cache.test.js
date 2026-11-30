import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mock, test } from "node:test";

const calls = {
  companySearch: 0,
  roleSearch: 0,
  companyAnalysis: 0,
  roleAnalysis: 0,
  roleSearchDelay: 0,
};

const companyDocument = {
  _id: "company-research-1",
  companyName: "Google",
  normalizedCompanyName: "google",
  companyOverview: "Company overview",
  industry: "Technology",
  productsAndServices: ["Search"],
  companyValues: ["Focus"],
  sources: [],
  status: "completed",
  expiresAt: new Date(Date.now() + 60_000),
};
const roleDocuments = [];

function findRole(filter) {
  return roleDocuments.find((document) =>
    (!filter.companyResearch ||
      document.companyResearch.toString() === filter.companyResearch.toString()) &&
    (!filter.normalizedRole || document.normalizedRole === filter.normalizedRole) &&
    (!filter.jobDescriptionHash ||
      document.jobDescriptionHash === filter.jobDescriptionHash)
  ) || null;
}

function fingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

mock.module("../src/models/CompanyResearch.model.js", {
  exports: {
    default: {
      findOne: async (filter) =>
        filter.normalizedCompanyName === companyDocument.normalizedCompanyName
          ? companyDocument
          : null,
      updateOne: async () => ({ matchedCount: 1 }),
      findOneAndUpdate: async (filter, update) => {
        if (update.$set.status === "processing") {
          if (
            companyDocument.status === "processing" &&
            companyDocument.lockExpiresAt > new Date()
          ) {
            return null;
          }
          Object.assign(companyDocument, update.$set);
          return companyDocument;
        }

        if (companyDocument.lockToken !== filter.lockToken) return null;
        Object.assign(companyDocument, update.$set);
        return companyDocument;
      },
    },
  },
});

mock.module("../src/models/RoleSearch.model.js", {
  exports: {
    default: {
      findOne: async (filter) => findRole(filter),
      updateOne: async (filter, update, options) => {
        if (options?.upsert && !findRole(filter)) {
          roleDocuments.push({
            _id: `role-research-${roleDocuments.length + 1}`,
            ...filter,
            ...update.$setOnInsert,
          });
        }
        return { matchedCount: 1 };
      },
      findOneAndUpdate: async (filter, update) => {
        const document = filter._id
          ? roleDocuments.find((item) => item._id === filter._id)
          : findRole(filter);
        if (!document) return null;

        if (update.$set.status === "processing") {
          if (
            document.status === "processing" &&
            document.lockExpiresAt > new Date()
          ) {
            return null;
          }
          Object.assign(document, update.$set);
          return document;
        }

        if (document.lockToken !== filter.lockToken) return null;
        Object.assign(document, update.$set);
        return document;
      },
    },
  },
});

mock.module("../src/services/CompanyResearch/SearchCompanyInformation.Service.js", {
  exports: {
    SearchCompanyInformation: async () => {
      calls.companySearch += 1;
      return { pages: [{ url: "https://example.com" }] };
    },
  },
});
mock.module("../src/services/CompanyResearch/SearchRoleInformation.Service.js", {
  exports: {
    SearchRoleInformation: async () => {
      calls.roleSearch += 1;
      if (calls.roleSearchDelay) {
        await new Promise((resolve) => setTimeout(resolve, calls.roleSearchDelay));
      }
      return { pages: [{ url: "https://example.com/role" }] };
    },
  },
});
mock.module("../src/services/CompanyResearch/AnalyzeCompanyInformation.Service.js", {
  exports: {
    AnalyzeCompanyInformation: async () => {
      calls.companyAnalysis += 1;
      return {
        companyOverview: "Refreshed company overview",
        industry: "Technology",
        productsAndServices: ["Search"],
        companyValues: ["Focus"],
        sources: [],
      };
    },
  },
});
mock.module("../src/services/CompanyResearch/AnalyzeRoleInformation.Service.js", {
  exports: {
    AnalyzeRoleInformation: async () => {
      calls.roleAnalysis += 1;
      return {
        targetRole: { title: "Backend Developer" },
        technicalRequirements: {},
        softSkills: [],
        resumeKeywords: [],
        interviewExpectations: {},
        sources: [],
      };
    },
  },
});
mock.module("../src/services/GeminiRequest.js", {
  exports: {
    createContentFingerprint: fingerprint,
    throwIfGeminiQuotaCooldownActive: () => {},
  },
});
mock.module("../src/services/ResumeGenerationTiming.js", {
  exports: {
    logResumeGenerationTiming: () => {},
    measureResumeGenerationStage: async (_stage, operation) => operation(),
  },
});

const { ResearchCompany } = await import(
  "../src/services/CompanyResearch/CompanyResearch.Service.js"
);

function expectedRoleHash(jobDescription) {
  return fingerprint({
    companyResearchId: companyDocument._id,
    normalizedRole: "backend developer (node.js)",
    jobDescription: jobDescription.trim().toLowerCase().replace(/\s+/g, " "),
  });
}

test("reuses completed company and role records without provider or Gemini calls", async () => {
  const jobDescription = "Build APIs with Node.js";
  roleDocuments.push({
    _id: "role-research-cached",
    companyResearch: companyDocument._id,
    normalizedRole: "backend developer (node.js)",
    jobDescriptionHash: expectedRoleHash(jobDescription),
    targetRole: { title: "Backend Developer" },
    technicalRequirements: {},
    softSkills: [],
    resumeKeywords: [],
    interviewExpectations: {},
    sources: [],
    status: "completed",
    expiresAt: new Date(Date.now() + 60_000),
  });

  const result = await ResearchCompany({
    companyName: "  GOOGLE  ",
    targetRole: " Backend   Developer (Node.js) ",
    jobDescription,
  });

  assert.equal(result.companyName, "Google");
  assert.equal(calls.companySearch, 0);
  assert.equal(calls.roleSearch, 0);
  assert.equal(calls.companyAnalysis, 0);
  assert.equal(calls.roleAnalysis, 0);
});

test("refreshes role research only when the normalized job description fingerprint changes", async () => {
  const changedDescription = "Build APIs with Node.js and MongoDB";
  const result = await ResearchCompany({
    companyName: "Google",
    targetRole: "Backend Developer (Node.js)",
    jobDescription: changedDescription,
  });

  assert.equal(result.companyName, "Google");
  assert.equal(calls.companySearch, 0);
  assert.equal(calls.companyAnalysis, 0);
  assert.equal(calls.roleSearch, 1);
  assert.equal(calls.roleAnalysis, 1);

  await ResearchCompany({
    companyName: "Google",
    targetRole: "Backend Developer (Node.js)",
    jobDescription: `  ${changedDescription}\n`,
  });

  assert.equal(calls.companySearch, 0);
  assert.equal(calls.roleSearch, 1);
  assert.equal(calls.roleAnalysis, 1);
});

test("reuses company research for a different role", async () => {
  const roleSearchCallsBefore = calls.roleSearch;
  await ResearchCompany({
    companyName: "Google",
    targetRole: "Staff Backend Engineer",
    jobDescription: "Build APIs with Node.js",
  });

  assert.equal(calls.companySearch, 0);
  assert.equal(calls.roleSearch, roleSearchCallsBefore + 1);
});

test("refreshes an expired role record", async () => {
  const cachedRole = roleDocuments[0];
  cachedRole.expiresAt = new Date(Date.now() - 1_000);
  const roleSearchCallsBefore = calls.roleSearch;

  await ResearchCompany({
    companyName: "Google",
    targetRole: "Backend Developer (Node.js)",
    jobDescription: "Build APIs with Node.js",
  });

  assert.equal(calls.companySearch, 0);
  assert.equal(calls.roleSearch, roleSearchCallsBefore + 1);
  assert.ok(cachedRole.expiresAt > new Date());
});

test("refreshes expired company research and keeps matching role research", async () => {
  const jobDescription = "Company refresh with valid role cache";
  roleDocuments.push({
    _id: "role-research-company-refresh",
    companyResearch: companyDocument._id,
    normalizedRole: "backend developer",
    jobDescriptionHash: fingerprint({
      companyResearchId: companyDocument._id,
      normalizedRole: "backend developer",
      jobDescription: jobDescription.toLowerCase(),
    }),
    targetRole: { title: "Backend Developer" },
    technicalRequirements: {},
    softSkills: [],
    resumeKeywords: [],
    interviewExpectations: {},
    sources: [],
    status: "completed",
    expiresAt: new Date(Date.now() + 60_000),
  });
  companyDocument.expiresAt = new Date(Date.now() - 1_000);
  const roleSearchCallsBefore = calls.roleSearch;

  const result = await ResearchCompany({
    companyName: "Google",
    targetRole: "Backend Developer",
    jobDescription,
  });

  assert.equal(result.companyOverview, "Refreshed company overview");
  assert.equal(calls.companySearch, 1);
  assert.equal(calls.companyAnalysis, 1);
  assert.equal(calls.roleSearch, roleSearchCallsBefore);
});

test("shares one role research operation across simultaneous identical requests", async () => {
  const jobDescription = "Concurrent cache lock test";
  const roleSearchCallsBefore = calls.roleSearch;
  calls.roleSearchDelay = 80;

  try {
    const results = await Promise.all([
      ResearchCompany({
        companyName: "Google",
        targetRole: "Backend Developer (Node.js)",
        jobDescription,
      }),
      ResearchCompany({
        companyName: "Google",
        targetRole: "Backend Developer (Node.js)",
        jobDescription,
      }),
    ]);

    assert.equal(results.length, 2);
    assert.equal(calls.roleSearch, roleSearchCallsBefore + 1);
  } finally {
    calls.roleSearchDelay = 0;
  }
});
