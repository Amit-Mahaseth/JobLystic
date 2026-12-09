
import InterviewReportModel from "../models/Report.model.js";
import GenerateAiResumeModel from "../models/GenerateAiResume.model.js";

import { generateResumePdf } from "../services/AiResume/GenerateResumePdf.Service.js";
import { ResearchCompany } from "../services/CompanyResearch/CompanyResearch.Service.js";

import { createContentFingerprint } from "../services/GeminiRequest.js";
import { getResumeGenerationErrorResponse } from "../errors/ResumeGenerationError.Handler.js";
import {
  logResumeGenerationTiming,
  measureResumeGenerationStage,
} from "../services/ResumeGenerationTiming.js";
import {
  emitProcessingCompleted,
  emitProcessingFailed,
  emitProcessingProgress,
  isValidOperationId,
} from "../services/socket.service.js";

const inFlightResumeGenerations = new Map();

function sendResumePdf(res, reportId, pdfBuffer, metadata = {}) {
  res.set({
    "Content-Type": metadata.contentType || "application/pdf",
    "Content-Disposition":
      `attachment; filename="${metadata.fileName || `Generated-Resume-${reportId}.pdf`}"`,
  });

  return res.status(200).send(pdfBuffer);
}

async function GenerateResumePdf(req, res) {
  const operationId = req.get("x-operation-id");
  if (!isValidOperationId(operationId)) {
    return res.status(400).json({ msg: "A valid operation ID is required" });
  }

  const userId = req.user?.id;
  if (typeof userId !== "string" || !userId) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  const requestStartedAt = Date.now();
  let stage = "report_lookup";

  try {
    const { reportId } = req.params;

    emitProcessingProgress(userId, operationId, "Loading your interview report.");
    const Report = await measureResumeGenerationStage(stage, () =>
      InterviewReportModel.findOne({
        _id: reportId,
        user: req.user.id,
      })
    );

    if (!Report) {
      return res.status(404).json({
        msg: "Report Not Found",
      });
    }

    const CompanyName =
      typeof req.body?.CompanyName === "string"
        ? req.body.CompanyName.trim()
        : "";

    if (!CompanyName) {
      return res.status(400).json({
        msg: "Company name is required",
      });
    }

    const {
      SelfDescription,
      jobDescription,
      targetRole,
    } = Report;

    const resumeText = Report.resume?.extractedText || "";
    const extractedLinks = Report.resume?.extractedLinks || [];

    if (!resumeText) {
      return res.status(400).json({
        msg: "Extracted resume text not found",
      });
    }

    const sourceFingerprint = createContentFingerprint({
      resumeText,
      extractedLinks,
      SelfDescription: SelfDescription || "",
      jobDescription,
      targetRole,
      CompanyName,
    });

    stage = "resume_cache_lookup";
    emitProcessingProgress(userId, operationId, "Checking for a previously generated resume.");
    const existingGeneratedResume = await measureResumeGenerationStage(stage, () =>
      GenerateAiResumeModel.findOne({
        report: Report._id,
        user: req.user.id,
        sourceFingerprint,
      }).select("data contentType fileName")
    );

    if (existingGeneratedResume?.data) {
      logResumeGenerationTiming("resume_cache", { outcome: "hit" });
      emitProcessingCompleted(userId, operationId);
      return sendResumePdf(
        res,
        reportId,
        existingGeneratedResume.data,
        existingGeneratedResume
      );
    }

    logResumeGenerationTiming("resume_cache", { outcome: "miss" });
    const generationKey = createContentFingerprint({
      reportId: String(Report._id),
      userId: String(req.user.id),
      sourceFingerprint,
    });

    const existingGeneration = inFlightResumeGenerations.get(generationKey);
    if (existingGeneration) {
      stage = "resume_inflight_wait";
      emitProcessingProgress(userId, operationId, "Waiting for the matching resume generation to finish.");
      const pdfBuffer = await measureResumeGenerationStage(
        stage,
        () => existingGeneration
      );
      logResumeGenerationTiming("resume_inflight", { outcome: "shared" });
      emitProcessingCompleted(userId, operationId);
      return sendResumePdf(res, reportId, pdfBuffer);
    }

    const generationPromise = (async () => {
      stage = "company_role_research";
      let companyResearch = null;
      try {
        emitProcessingProgress(userId, operationId, "Researching the target company and role.");
        companyResearch = await measureResumeGenerationStage(stage, () =>
          ResearchCompany({
            companyName: CompanyName,
            targetRole,
            jobDescription,
          })
        );
      } catch (error) {
        if (error?.code !== "FIRECRAWL_SEARCH_FAILED") {
          throw error;
        }

        companyResearch = error.partialResearch || null;
        console.warn(JSON.stringify({
          event: "resume_research_fallback",
          researchType: error.researchType || "unknown",
          reason: "firecrawl_unavailable",
          usedPartialCompanyResearch: Boolean(error.partialResearch)
        }));
      }

      stage = "resume_generation";
      emitProcessingProgress(userId, operationId, "Generating your tailored resume PDF.");
      const pdfData = await measureResumeGenerationStage(stage, () =>
        generateResumePdf({
          resume: resumeText,
          extractedLinks,
          SelfDescription,
          jobDescription,
          targetRole,
          companyResearch,
        })
      );
      const pdfBuffer = Buffer.from(pdfData);

      stage = "resume_pdf_save";
      emitProcessingProgress(userId, operationId, "Saving your generated resume.");
      await measureResumeGenerationStage(stage, () =>
        GenerateAiResumeModel.findOneAndUpdate(
          {
            report: Report._id,
            user: req.user.id,
          },
          {
            $set: {
              report: Report._id,
              user: req.user.id,
              data: pdfBuffer,
              fileName: `Generated-Resume-${reportId}.pdf`,
              contentType: "application/pdf",
              sourceFingerprint,
              generatedAt: new Date(),
            },
          },
          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        )
      );

      return pdfBuffer;
    })();

    inFlightResumeGenerations.set(generationKey, generationPromise);
    try {
      const pdfBuffer = await generationPromise;
      emitProcessingCompleted(userId, operationId);
      return sendResumePdf(res, reportId, pdfBuffer);
    } finally {
      if (inFlightResumeGenerations.get(generationKey) === generationPromise) {
        inFlightResumeGenerations.delete(generationKey);
      }
    }

  } catch (err) {
    const response = getResumeGenerationErrorResponse(err);
    const safeCode =
      typeof err?.code === "string" && /^[A-Z0-9_]{1,60}$/.test(err.code)
        ? err.code
        : response.body.code;
    console.error(`[ResumeGeneration] failed stage=${stage} code=${safeCode}`);
    emitProcessingFailed(
      userId,
      operationId,
      response.body.msg || "Your resume could not be generated.",
    );

    if (response.body.retryAfterSeconds) {
      res.set("Retry-After", String(response.body.retryAfterSeconds));
    }
    return res.status(response.status).json(response.body);
  } finally {
    logResumeGenerationTiming("request_total", {
      durationMs: Date.now() - requestStartedAt,
    });
  }
}


async function GetGeneratedResumePdf(req, res) {
  const requestStartedAt = Date.now();
  try {
    const { reportId } = req.params;

    const generatedResume = await measureResumeGenerationStage(
      "resume_download_lookup",
      () => GenerateAiResumeModel.findOne({
        report: reportId,
        user: req.user.id,
      }).select("data fileName contentType")
    );

    if (!generatedResume?.data) {
      return res.status(404).json({
        msg: "Generated resume not found",
      });
    }

    res.set({
      "Content-Type":
        generatedResume.contentType || "application/pdf",

      "Content-Disposition":
        `attachment; filename="${generatedResume.fileName || `Generated-Resume-${reportId}.pdf`}"`,
    });

    return res.status(200).send(generatedResume.data);

  } catch (err) {
    const response = getResumeGenerationErrorResponse(err);
    console.error(`[ResumeGeneration] failed stage=resume_download code=${response.body.code}`);
    return res.status(response.status).json(response.body);
  } finally {
    logResumeGenerationTiming("download_total", {
      durationMs: Date.now() - requestStartedAt,
    });
  }
}


export default {
  GenerateResumePdf,
  GetGeneratedResumePdf,
};
