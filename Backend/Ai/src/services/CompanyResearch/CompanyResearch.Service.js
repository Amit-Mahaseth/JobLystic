import { randomUUID } from "node:crypto";
import CompanyResearchModel from "../../models/CompanyResearch.model.js";
import RoleResearchModel from '../../models/RoleSearch.model.js';
import { SearchCompanyInformation } from "./SearchCompanyInformation.Service.js";
import { SearchRoleInformation } from "./SearchRoleInformation.Service.js";

import { AnalyzeCompanyInformation } from './AnalyzeCompanyInformation.Service.js';
import { AnalyzeRoleInformation } from './AnalyzeRoleInformation.Service.js';

import {
  createContentFingerprint,
  throwIfGeminiQuotaCooldownActive,
} from "../GeminiRequest.js";
import {
  logResumeGenerationTiming,
  measureResumeGenerationStage,
} from "../ResumeGenerationTiming.js";

const COMPANY_CACHE_DAYS = 30;
const ROLE_CACHE_DAYS = 14;
const RESEARCH_LOCK_DURATION_MS = 5 * 60 * 1000;
const RESEARCH_LOCK_HEARTBEAT_MS = 60 * 1000;

function NormalizeText(value) {
  return typeof value === "string"
    ? value.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ")
    : "";
}

function GetExpiryDate(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function IsCacheValid(document) {
  return (
    document &&
    document.status === "completed" &&
    document.expiresAt &&
    document.expiresAt > new Date()
  );
}

function GetCacheMissReason(document, now = new Date()) {
  if (!document) return "record_missing";
  if (document.status !== "completed") return "status_not_completed";
  if (!document.expiresAt) return "expiry_missing";
  const expiryTime = new Date(document.expiresAt).getTime();
  if (!Number.isFinite(expiryTime)) return "expiry_invalid";
  if (expiryTime <= now.getTime()) return "expired";
  return null;
}

function LogResearchCache(payload) {
  console.info(JSON.stringify({
    event: "research_cache",
    ...payload
  }));
}

function StartResearchLockHeartbeat({ Model, document, lockToken }) {
  let stopped = false;
  let timer;

  const renew = async () => {
    try {
      const result = await Model.updateOne(
        {
          _id: document._id,
          lockToken,
          status: "processing"
        },
        {
          $set: {
            lockExpiresAt: new Date(Date.now() + RESEARCH_LOCK_DURATION_MS)
          }
        }
      );

      if (result.matchedCount === 0) {
        console.error(JSON.stringify({
          event: "research_lock_heartbeat",
          outcome: "lock_lost",
          documentId: String(document._id)
        }));
        return;
      }
    } catch (error) {
      console.error(JSON.stringify({
        event: "research_lock_heartbeat",
        outcome: "renewal_failed",
        documentId: String(document._id),
        errorName: error?.name || "Error"
      }));
    }

    if (!stopped) {
      timer = setTimeout(renew, RESEARCH_LOCK_HEARTBEAT_MS);
    }
  };

  timer = setTimeout(renew, RESEARCH_LOCK_HEARTBEAT_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

async function ReleaseFailedResearchLock({
  Model,
  document,
  lockToken,
  researchType,
  error
}) {
  try {
    const result = await Model.updateOne(
      {
        _id: document._id,
        lockToken
      },
      {
        $set: {
          status: "failed",
          lastError: error.code || `${researchType} research failed`,
          lockToken: null,
          lockExpiresAt: null
        }
      }
    );

    if (result.matchedCount === 0) {
      console.error(JSON.stringify({
        event: "research_lock_release",
        researchType,
        outcome: "lock_not_owned",
        documentId: String(document._id)
      }));
    }
  } catch (releaseError) {
    console.error(JSON.stringify({
      event: "research_lock_release",
      researchType,
      outcome: "release_failed",
      documentId: String(document._id),
      errorName: releaseError?.name || "Error"
    }));
  }
}

function MergeSources(companySources = [], roleSources = []) {
  return [
    ...new Map(
      [...companySources, ...roleSources]
        .filter(source => source.url)
        .map(source => [source.url, source])
    ).values()
  ];
}

function createFirecrawlError(researchType, cause) {
  const error = new Error(`${researchType} research search provider request failed.`);
  error.code = "FIRECRAWL_SEARCH_FAILED";
  error.researchType = researchType;
  error.cause = cause;
  return error;
}

async function WaitForResearch({
  Model,
  filter,
  researchType,
  timeout = 120000,
  interval = 2000
}) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    const document = await Model.findOne(filter);


    if (IsCacheValid(document)) {
      return document;
    }

    if (document?.status === "failed") {
      const error = new Error("Company or role research failed.");
      error.researchType = researchType;
      if (
        document.lastError === "GEMINI_QUOTA_EXHAUSTED" ||
        document.lastError === "GEMINI_SERVICE_UNAVAILABLE" ||
        document.lastError === "FIRECRAWL_SEARCH_FAILED"
      ) {
        error.code = document.lastError;
      }
      throw error;
    }


    const lockExpired =
      !document?.lockToken ||
      !document?.lockExpiresAt ||
      document.lockExpiresAt <= new Date();

    if (lockExpired) {
      return null;
    }

    await new Promise(resolve =>
      setTimeout(resolve, interval)
    );
  }

  const error = new Error("Company or role research is still processing.");
  error.code = "RESEARCH_WAIT_TIMEOUT";
  error.researchType = researchType;
  throw error;
}

async function GetCompanyResearch(companyName) {
  const normalizedCompanyName = NormalizeText(companyName);
  const filter = { normalizedCompanyName };

  const defaults = {
    companyName,
    normalizedCompanyName,
    status: "failed"
  };


  let companyData = await measureResumeGenerationStage(
    "company_cache_lookup",
    () => CompanyResearchModel.findOne(filter)
  );

  if (IsCacheValid(companyData)) {
    LogResearchCache({
      researchType: "company",
      normalizedCompanyName,
      outcome: "hit",
      documentId: String(companyData._id),
      status: companyData.status,
      expiresAt: companyData.expiresAt
    });
    logResumeGenerationTiming("company_cache", { outcome: "hit" });
    return companyData;
  }

  LogResearchCache({
    researchType: "company",
    normalizedCompanyName,
    outcome: "miss",
    reason: GetCacheMissReason(companyData),
    documentId: companyData?._id ? String(companyData._id) : null,
    status: companyData?.status || null,
    expiresAt: companyData?.expiresAt || null
  });

  throwIfGeminiQuotaCooldownActive(
    "company_research",
    "gemini-3.5-flash-lite",
  );

  const lock = await measureResumeGenerationStage(
    "company_lock_acquire",
    () => AcquireResearchLock({
      Model: CompanyResearchModel,
      filter,
      defaults
    })
  );

if (!lock) {

  const cachedData = await measureResumeGenerationStage(
    "company_lock_wait",
    () => WaitForResearch({
      Model: CompanyResearchModel,
      filter,
      researchType: "company"
    })
  );

  if (cachedData) {
    LogResearchCache({
      researchType: "company",
      normalizedCompanyName,
      outcome: "hit_after_wait",
      documentId: String(cachedData._id),
      status: cachedData.status,
      expiresAt: cachedData.expiresAt
    });
    logResumeGenerationTiming("company_cache", { outcome: "hit_after_wait" });
    return cachedData;
  }

  return GetCompanyResearch(companyName);
}

  const { document, lockToken } = lock;
  const stopHeartbeat = StartResearchLockHeartbeat({
    Model: CompanyResearchModel,
    document,
    lockToken
  });

  try {

    logResumeGenerationTiming("company_cache", { outcome: "miss" });
    console.info(JSON.stringify({
      event: "research_provider_call",
      provider: "firecrawl",
      researchType: "company"
    }));
    let searchData;
    try {
      searchData = await measureResumeGenerationStage(
        "company_firecrawl_search",
        () => SearchCompanyInformation({ companyName })
      );
    } catch (error) {
      throw createFirecrawlError("company", error);
    }

    if (!searchData.pages.length) {
      throw new Error("No company information found");
    }


    const analysis = await measureResumeGenerationStage(
      "company_gemini_analysis",
      () => AnalyzeCompanyInformation(searchData)
    );


    companyData = await measureResumeGenerationStage(
      "company_cache_save",
      () => CompanyResearchModel.findOneAndUpdate(
        {
          _id: document._id,
          lockToken
        },
        {
          $set: {
            companyName,
            normalizedCompanyName,
            ...analysis,
            status: "completed",
            analyzedAt: new Date(),
            expiresAt: GetExpiryDate(COMPANY_CACHE_DAYS),
            lockToken: null,
            lockExpiresAt: null,
            lastError: null
          }
        },
        {
          new: true,
          runValidators: true
        }
      )
    );

    if (!companyData) {
      throw new Error("Company research lock expired or was lost");
    }


    return companyData;

  } catch (error) {
    await ReleaseFailedResearchLock({
      Model: CompanyResearchModel,
      document,
      lockToken,
      researchType: "company",
      error
    });
    throw error;
  } finally {
    stopHeartbeat();
  }
}


async function GetRoleResearch({
  companyResearch,
  companyName,
  targetRole,
  jobDescription
}) {
  const normalizedRole = NormalizeText(targetRole);
  const normalizedJobDescription = NormalizeText(jobDescription || "");

  const jobDescriptionHash = createContentFingerprint({
    companyResearchId: companyResearch._id.toString(),
    normalizedRole,
    jobDescription: normalizedJobDescription
  });

  const filter = {
    companyResearch: companyResearch._id,
    normalizedRole,
    jobDescriptionHash
  };

  const defaults = {
    ...filter,
    status: "failed"
  };


  let roleData = await measureResumeGenerationStage(
    "role_cache_lookup",
    () => RoleResearchModel.findOne(filter)
  );

  if (IsCacheValid(roleData)) {
    LogResearchCache({
      researchType: "role",
      normalizedRole,
      generatedJobDescriptionHash: jobDescriptionHash,
      storedJobDescriptionHash: roleData.jobDescriptionHash,
      outcome: "hit",
      documentId: String(roleData._id),
      status: roleData.status,
      expiresAt: roleData.expiresAt
    });
    logResumeGenerationTiming("role_cache", { outcome: "hit" });
    return roleData;
  }

  const storedRoleData = roleData || await measureResumeGenerationStage(
    "role_cache_diagnostic_lookup",
    () => RoleResearchModel.findOne({
      companyResearch: companyResearch._id,
      normalizedRole
    })
  );
  const missReason = storedRoleData
    ? storedRoleData.jobDescriptionHash !== jobDescriptionHash
      ? "job_description_hash_mismatch"
      : GetCacheMissReason(storedRoleData)
    : "record_missing";
  LogResearchCache({
    researchType: "role",
    companyResearchId: String(companyResearch._id),
    normalizedRole,
    generatedJobDescriptionHash: jobDescriptionHash,
    storedJobDescriptionHash: storedRoleData?.jobDescriptionHash || null,
    outcome: "miss",
    reason: missReason,
    documentId: storedRoleData?._id ? String(storedRoleData._id) : null,
    status: storedRoleData?.status || null,
    expiresAt: storedRoleData?.expiresAt || null
  });

  throwIfGeminiQuotaCooldownActive(
    "role_research",
    "gemini-3.5-flash-lite",
  );

  const lock = await measureResumeGenerationStage(
    "role_lock_acquire",
    () => AcquireResearchLock({
      Model: RoleResearchModel,
      filter,
      defaults
    })
  );

  if (!lock) {


    const cachedData = await measureResumeGenerationStage(
      "role_lock_wait",
      () => WaitForResearch({
        Model: RoleResearchModel,
        filter,
        researchType: "role"
      })
    );

    if (cachedData) {
      LogResearchCache({
        researchType: "role",
        normalizedRole,
        generatedJobDescriptionHash: jobDescriptionHash,
        storedJobDescriptionHash: cachedData.jobDescriptionHash,
        outcome: "hit_after_wait",
        documentId: String(cachedData._id),
        status: cachedData.status,
        expiresAt: cachedData.expiresAt
      });
      logResumeGenerationTiming("role_cache", { outcome: "hit_after_wait" });
      return cachedData;
    }


    return GetRoleResearch({
      companyResearch,
      companyName,
      targetRole,
      jobDescription
    });
  }

  const { document, lockToken } = lock;
  const stopHeartbeat = StartResearchLockHeartbeat({
    Model: RoleResearchModel,
    document,
    lockToken
  });

  try {

    logResumeGenerationTiming("role_cache", { outcome: "miss" });
    console.info(JSON.stringify({
      event: "research_provider_call",
      provider: "firecrawl",
      researchType: "role"
    }));
    let searchData;
    try {
      searchData = await measureResumeGenerationStage(
        "role_firecrawl_search",
        () => SearchRoleInformation({
          companyName,
          targetRole,
          jobDescription
        })
      );
    } catch (error) {
      throw createFirecrawlError("role", error);
    }

    if (!searchData.pages.length && !jobDescription) {
      throw new Error("No role information found");
    }

    const analysis = await measureResumeGenerationStage(
      "role_gemini_analysis",
      () => AnalyzeRoleInformation(searchData)
    );


    roleData = await measureResumeGenerationStage(
      "role_cache_save",
      () => RoleResearchModel.findOneAndUpdate(
        {
          _id: document._id,
          lockToken
        },
        {
          $set: {
            ...analysis,
            status: "completed",
            analyzedAt: new Date(),
            expiresAt: GetExpiryDate(ROLE_CACHE_DAYS),
            lockToken: null,
            lockExpiresAt: null,
            lastError: null
          }
        },
        {
          new: true,
          runValidators: true
        }
      )
    );

    if (!roleData) {
      throw new Error("Role research lock expired or was lost");
    }

    logResumeGenerationTiming("role_research", { outcome: "completed" });

    return roleData;

  } catch (error) {
    await ReleaseFailedResearchLock({
      Model: RoleResearchModel,
      document,
      lockToken,
      researchType: "role",
      error
    });
    throw error;
  } finally {
    stopHeartbeat();
  }
}


async function ResearchCompany({
  companyName,
  targetRole,
  jobDescription
}) {
  return measureResumeGenerationStage("research_total", async () => {
    if (!companyName?.trim()) {
      throw new Error("Company name is required");
    }

    if (!targetRole?.trim()) {
      throw new Error("Target role is required");
    }

    const companyResearch = await GetCompanyResearch(companyName);
    const companyResult = {
      companyName: companyResearch.companyName,
      companyOverview: companyResearch.companyOverview,
      industry: companyResearch.industry,
      productsAndServices: companyResearch.productsAndServices,
      companyValues: companyResearch.companyValues,
      targetRole: {
        title: targetRole,
        responsibilities: [],
        requiredQualifications: [],
        preferredQualifications: [],
        eligibilityCriteria: []
      },
      technicalRequirements: {
        programmingLanguages: [],
        frameworks: [],
        databases: [],
        tools: [],
        cloudPlatforms: [],
        otherSkills: []
      },
      softSkills: [],
      resumeKeywords: [],
      interviewExpectations: {
        rounds: [],
        technicalTopics: []
      },
      sources: MergeSources(companyResearch.sources)
    };

    let roleResearch;
    try {
      roleResearch = await GetRoleResearch({
        companyResearch,
        companyName,
        targetRole,
        jobDescription
      });
    } catch (error) {
      if (error.code === "FIRECRAWL_SEARCH_FAILED") {
        error.partialResearch = companyResult;
      }
      throw error;
    }

    return {
      ...companyResult,
      targetRole: roleResearch.targetRole,
      technicalRequirements: roleResearch.technicalRequirements,
      softSkills: roleResearch.softSkills,
      resumeKeywords: roleResearch.resumeKeywords,
      interviewExpectations: roleResearch.interviewExpectations,
      sources: MergeSources(companyResearch.sources, roleResearch.sources)
    };
  });
}

async function EnsureResearchDocument(Model, filter, defaults) {
  try {
    await Model.updateOne(
      filter,
      {
        $setOnInsert: defaults
      },
      {
        upsert: true
      }
    );
  } catch (error) {

    if (error.code !== 11000) {
      throw error;
    }
  }
}

async function AcquireResearchLock({ Model, filter, defaults }) {
  await EnsureResearchDocument(Model, filter, defaults);

  const now = new Date();
  const lockToken = randomUUID();

  const document = await Model.findOneAndUpdate(
    {
      ...filter,

      $and: [

        {
          $or: [
            { status: { $ne: "completed" } },
            { expiresAt: { $lte: now } },
            { expiresAt: null },
            { expiresAt: { $exists: false } }
          ]
        },


        {
          $or: [
            { status: { $ne: "processing" } },
            { lockExpiresAt: { $lte: now } }
          ]
        },


        {
          $or: [
            { lockToken: null },
            { lockToken: { $exists: false } },
            { lockExpiresAt: { $lte: now } }
          ]
        }
      ]
    },
    {
      $set: {
        status: "processing",
        lockToken,
        lockExpiresAt: new Date(now.getTime() + RESEARCH_LOCK_DURATION_MS),
        lastError: null
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!document) {
    return null;
  }

  return {
    document,
    lockToken
  };
}
export {
  GetCompanyResearch,
  GetRoleResearch,
  ResearchCompany
};
