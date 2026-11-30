
import mongoose from "mongoose";
import InterviewReportModel from "../models/Report.model.js";
import AnalyzeProjectModel from "../models/AnalyzeProject.model.js";

import {
  getAvailableProjects,
  analyzeSingleProject,
} from "../services/ProjectAnalyze/ProjectAnalyze.Service.js";
import {
  createContentFingerprint,
  getGeminiQuotaResponse,
  getGeminiInputBudgetResponse,
  getGeminiServiceUnavailableResponse,
  getGeminiNetworkResponse,
} from "../services/GeminiRequest.js";
import {
  emitProcessingCompleted,
  emitProcessingFailed,
  emitProcessingProgress,
  isValidOperationId,
} from "../services/socket.service.js";

function getGeminiRequestErrorResponse(error) {
  return (
    getGeminiInputBudgetResponse(error) ||
    getGeminiQuotaResponse(error) ||
    getGeminiServiceUnavailableResponse(error) ||
    getGeminiNetworkResponse(error)
  );
}

function hasErrorsForSource(project, source) {
  const errorSources = source === "deployed" ? ["deployed", "lighthouse"] : ["github"];
  return project?.errors?.some((error) => {
    const errorSource =
      typeof error?.source === "string" ? error.source.toLowerCase() : "";
    return errorSources.some((candidate) => errorSource.startsWith(candidate));
  }) ?? false;
}

async function GetProjectAnalysisById(req, res) {
  try {
    const { projectId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return res.status(400).json({ msg: "Invalid project ID" });
    }

    const analysis = await AnalyzeProjectModel.findOne({
      user: req.user.id,
      "projects._id": new mongoose.Types.ObjectId(projectId),
    })
      .select("report projects updatedAt")
      .lean();

    const project = analysis?.projects.find(
      (item) => String(item._id).toLowerCase() === projectId.toLowerCase()
    );
    if (!analysis || !project) {
      return res.status(404).json({ msg: "Project analysis not found" });
    }

    const report = await InterviewReportModel.findOne({
      _id: analysis.report,
      user: req.user.id,
    })
      .select("reportTitle targetRole resumeTitle")
      .lean();

    return res.status(200).json({
      msg: "Project analysis found",
      Project: project,
      report,
      analysisDate: analysis.updatedAt,
    });
  } catch (error) {
    const quotaResponse = getGeminiRequestErrorResponse(error);
    if (quotaResponse) {
      return res.status(quotaResponse.status).json(quotaResponse.body);
    }
    return res.status(500).json({
      msg: "Internal Server Error",
      error: error.message,
    });
  }
}


async function GetResumeProjectAnalysis(req, res) {
  try {
    const { reportId } = req.params;

    const analysis = await AnalyzeProjectModel.findOne({
      report: reportId,
      user: req.user.id,
    }).lean();

    return res.status(200).json({
      msg: analysis
        ? "Project analysis found"
        : "Project analysis not found",
      analyzed: Boolean(analysis),
      AnalyzedProject: {
        totalProjects: analysis?.projects?.length || 0,
        projects: analysis?.projects || [],
      },
    });
  } catch (error) {
    const quotaResponse = getGeminiRequestErrorResponse(error);
    if (quotaResponse) {
      return res.status(quotaResponse.status).json(quotaResponse.body);
    }
    return res.status(500).json({
      msg: "Internal Server Error",
      error: error.message,
    });
  }
}


async function GetAvailableProjects(req, res) {
  const operationId = req.get("x-operation-id");
  if (!isValidOperationId(operationId)) {
    return res.status(400).json({ msg: "A valid operation ID is required" });
  }

  const userId = req.user?.id;
  if (typeof userId !== "string" || !userId) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  try {
    const { reportId } = req.params;

    emitProcessingProgress(userId, operationId, "Loading your report and project links.");
    const report = await InterviewReportModel.findOne({
      _id: reportId,
      user: req.user.id,
    });

    if (!report) {
      return res.status(404).json({ msg: "Report Not Found" });
    }

    const resume = report.resume;

    if (
      typeof resume?.extractedText !== "string" ||
      !resume.extractedText.trim()
    ) {
      return res.status(400).json({
        msg: "Resume text not found",
      });
    }

    const extractedLinks = Array.isArray(resume.extractedLinks)
      ? resume.extractedLinks
      : [];

    const sourceFingerprint = createContentFingerprint({
      resumeText: resume.extractedText,
      extractedLinks,
    });
    const savedAnalysis = await AnalyzeProjectModel.findOne({
      report: report._id,
      user: req.user.id,
    });
    if (
      savedAnalysis?.availableProjectsFingerprint === sourceFingerprint
    ) {
      emitProcessingCompleted(userId, operationId);
      return res.status(200).json({
        msg: "Available projects fetched successfully",
        totalProjects: savedAnalysis.availableProjects.length,
        projects: savedAnalysis.availableProjects,
      });
    }

    emitProcessingProgress(userId, operationId, "Finding projects and matching repository or deployment links.");
    const projects = await getAvailableProjects(
      resume.extractedText,
      extractedLinks
    );

    const analysisDocument = savedAnalysis || new AnalyzeProjectModel({
      report: report._id,
      user: req.user.id,
      projects: [],
    });
    analysisDocument.availableProjects = projects;
    analysisDocument.availableProjectsFingerprint = sourceFingerprint;
    emitProcessingProgress(userId, operationId, "Saving the discovered project list.");
    await analysisDocument.save();

    emitProcessingCompleted(userId, operationId);
    return res.status(200).json({
      msg: "Available projects fetched successfully",
      totalProjects: projects.length,
      projects,
    });
  } catch (error) {
    const quotaResponse = getGeminiRequestErrorResponse(error);
    emitProcessingFailed(
      userId,
      operationId,
      quotaResponse?.body?.msg || "Projects could not be found.",
    );
    if (quotaResponse) {
      return res.status(quotaResponse.status).json(quotaResponse.body);
    }
    return res.status(500).json({
      msg: "Internal Server Error",
      error: error.message,
    });
  }
}
async function AnalyzeResumeProjects(req, res) {
  const operationId = req.get("x-operation-id");
  if (!isValidOperationId(operationId)) {
    return res.status(400).json({ msg: "A valid operation ID is required" });
  }

  const userId = req.user?.id;
  if (typeof userId !== "string" || !userId) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  try {
    const { reportId } = req.params;
    const { projectName, source } = req.body;

    if (
      !projectName?.trim() ||
      !["github", "deployed"].includes(source)
    ) {
      return res.status(400).json({
        msg: "Valid projectName and source are required",
      });
    }

    emitProcessingProgress(
      userId,
      operationId,
      `Loading your report for ${source === "github" ? "GitHub" : "deployed site"} analysis.`,
    );
    const report = await InterviewReportModel.findOne({
      _id: reportId,
      user: req.user.id,
    });

    if (!report) {
      return res.status(404).json({
        msg: "Report Not Found",
      });
    }

    const resume = report.resume;

    if (
      typeof resume?.extractedText !== "string" ||
      !resume.extractedText.trim()
    ) {
      return res.status(400).json({
        msg: "Resume text not found",
      });
    }


    let savedAnalysis = await AnalyzeProjectModel.findOne({
      report: report._id,
      user: req.user.id,
    });

    const existingProject = savedAnalysis?.projects.find(
      (project) =>
        project.ProjectName.trim().toLowerCase() ===
        projectName.trim().toLowerCase()
    );


    if (
      existingProject?.[source === "github" ? "Github" : "Deployed"] &&
      !hasErrorsForSource(existingProject, source)
    ) {
      emitProcessingCompleted(userId, operationId);
      return res.status(200).json({
        msg: `${source} project analysis already exists`,
        analyzed: true,
        cached: true,
        AnalyzedProject: existingProject,
      });
    }


    const extractedLinks = Array.isArray(resume.extractedLinks)
      ? resume.extractedLinks
      : [];

    const sourceFingerprint = createContentFingerprint({
      resumeText: resume.extractedText,
      extractedLinks,
    });
    let cachedAvailableProjects;
    if (
      savedAnalysis?.availableProjectsFingerprint === sourceFingerprint &&
      Array.isArray(savedAnalysis.availableProjects)
    ) {
      cachedAvailableProjects = savedAnalysis.availableProjects;
    } else {
      emitProcessingProgress(userId, operationId, "Finding the project's available source links.");
      cachedAvailableProjects = await getAvailableProjects(
        resume.extractedText,
        extractedLinks,
      );
      const analysisDocument = savedAnalysis || new AnalyzeProjectModel({
        report: report._id,
        user: req.user.id,
        projects: [],
      });
      analysisDocument.availableProjects = cachedAvailableProjects;
      analysisDocument.availableProjectsFingerprint = sourceFingerprint;
      await analysisDocument.save();
      savedAnalysis = analysisDocument;
    }

    emitProcessingProgress(
      userId,
      operationId,
      source === "github"
        ? "Reviewing the project's GitHub repositories."
        : "Reviewing the deployed website.",
    );
    const analyzedProject = await analyzeSingleProject(
      resume.extractedText,
      extractedLinks,
      projectName,
      source,
      cachedAvailableProjects,
    );

    let analysisDocument = savedAnalysis;

    if (!analysisDocument) {
      analysisDocument = new AnalyzeProjectModel({
        report: report._id,
        user: req.user.id,
        projects: [],
      });
    }


    const projectToUpdate = analysisDocument.projects.find(
      (project) =>
        project.ProjectName.trim().toLowerCase() ===
        analyzedProject.ProjectName.trim().toLowerCase()
    );

    if (projectToUpdate) {
      projectToUpdate[source === "github" ? "Github" : "Deployed"] =
        analyzedProject[source === "github" ? "Github" : "Deployed"];

      projectToUpdate.errors = analyzedProject.errors || [];
    } else {
      analysisDocument.projects.push(analyzedProject);
    }

    emitProcessingProgress(userId, operationId, "Saving the project analysis.");
    await analysisDocument.save();

    emitProcessingCompleted(userId, operationId);
    return res.status(200).json({
      msg: `${source} project analysis completed successfully`,
      analyzed: true,
      cached: false,
      AnalyzedProject: analyzedProject,
    });
  } catch (error) {
    const quotaResponse = getGeminiRequestErrorResponse(error);
    emitProcessingFailed(
      userId,
      operationId,
      quotaResponse?.body?.msg || "Project analysis could not be completed.",
    );
    if (quotaResponse) {
      return res.status(quotaResponse.status).json(quotaResponse.body);
    }
    return res.status(500).json({
      msg: "Internal Server Error",
      error: error.message,
    });
  }
}

export default {
  GetProjectAnalysisById,
  GetResumeProjectAnalysis,
  GetAvailableProjects,
  AnalyzeResumeProjects,
};
