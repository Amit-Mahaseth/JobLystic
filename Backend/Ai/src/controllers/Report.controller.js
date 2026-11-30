import mongoose from "mongoose";
import InterviewReportModel from "../models/Report.model.js";
import AnalyzeProjectModel from "../models/AnalyzeProject.model.js";
import GenerateAiResumeModel from "../models/GenerateAiResume.model.js";
import { InterviewReport } from "../services/Report/AnalyzeReport.Service.js";
import ExtractResume from "../services/Report/ExtractResume.Service.js";
import OptimizeReportInputs from "../services/Report/OptimizeReportInputs.Service.js";
import {
  createContentFingerprint,
  GeminiQuotaError,
  GeminiInputBudgetError,
  GeminiServiceUnavailableError,
  GeminiNetworkError,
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

async function getProjectAnalysesWithIds(userId) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  let projectAnalyses = await AnalyzeProjectModel.find({
    user: userId,
    projects: { $exists: true, $ne: [] },
  })
    .select("report projects updatedAt")
    .lean();

  const idBackfills = [];
  for (const analysis of projectAnalyses) {
    analysis.projects.forEach((project, index) => {
      if (!project._id) {
        idBackfills.push({
          updateOne: {
            filter: {
              _id: analysis._id,
              user: userObjectId,
              [`projects.${index}._id`]: { $in: [null] },
            },
            update: {
              $set: {
                [`projects.${index}._id`]: new mongoose.Types.ObjectId(),
              },
            },
          },
        });
      }
    });
  }

  if (idBackfills.length) {
    await AnalyzeProjectModel.collection.bulkWrite(idBackfills, { ordered: false });
    projectAnalyses = await AnalyzeProjectModel.find({
      user: userId,
      projects: { $exists: true, $ne: [] },
    })
      .select("report projects updatedAt")
      .lean();
  }

  if (projectAnalyses.some((analysis) => analysis.projects.some((project) => !project._id))) {
    throw new Error("Unable to persist IDs for existing project analyses");
  }

  return projectAnalyses;
}

async function GenerateInterviewReport(req, res) {
  const operationId = req.get("x-operation-id");
  if (!isValidOperationId(operationId)) {
    return res.status(400).json({ msg: "A valid operation ID is required" });
  }

  const userId = req.user?.id;
  if (typeof userId !== "string" || !userId) {
    return res.status(401).json({ msg: "Unauthorized" });
  }

  try {
    const { jobDescription, SelfDescription } = req.body;

    const ResumeFile = req.file;
    if (!ResumeFile) {
      return res.status(400).json({ msg: "Resume PDF is required" });
    }
    if (ResumeFile.mimetype !== "application/pdf") {
      return res.status(400).json({ msg: "Resume must be a PDF file" });
    }
if(!jobDescription || typeof jobDescription !== "string" || !jobDescription.trim()){
  return res.status(400).json({ msg: "Job description is required" });
}

const sourceFingerprint = createContentFingerprint({
  resumePdf: ResumeFile.buffer.toString("base64"),
  SelfDescription: SelfDescription || "",
  jobDescription,
});
emitProcessingProgress(userId, operationId, "Checking for an existing report.");
const existingReport = await InterviewReportModel.findOne({
  user: req.user.id,
  sourceFingerprint,
});
if (existingReport) {
  emitProcessingCompleted(userId, operationId);
  return res.status(200).json({
    msg: "Report already exists for unchanged source data",
    InterviewReportGenerated: existingReport,
  });
}

emitProcessingProgress(userId, operationId, "Extracting text and links from your resume.");
const {extractedText, extractedLinks} = await ExtractResume(ResumeFile.buffer);
let optimizedSelfDescription = SelfDescription;
let optimizedJobDescription = jobDescription;
try {
  emitProcessingProgress(userId, operationId, "Preparing your job and candidate details.");
  const optimizedInputs = await OptimizeReportInputs({
    selfDescription: SelfDescription,
    jobDescription,
  });

  optimizedSelfDescription =
    optimizedInputs.optimizedSelfDescription;

  optimizedJobDescription =
    optimizedInputs.optimizedJobDescription;

} catch (error) {
  if (
    error instanceof GeminiQuotaError ||
    error instanceof GeminiInputBudgetError ||
    error instanceof GeminiServiceUnavailableError ||
    error instanceof GeminiNetworkError
  ) {
    throw error;
  }
  console.error("Input optimization failed:", error.message);
}
    emitProcessingProgress(userId, operationId, "Generating your interview report.");
    const InterviewReportByAi = await InterviewReport({
      resume: extractedText,
      SelfDescription: optimizedSelfDescription,
      jobDescription: optimizedJobDescription,
    });

    emitProcessingProgress(userId, operationId, "Saving your completed report.");
const InterviewReportGenerated = await InterviewReportModel.create({
  ...InterviewReportByAi,

  user: req.user.id,
  sourceFingerprint,

  resume: {
    originalFile: {
      fileName: ResumeFile.originalname,
      mimeType: ResumeFile.mimetype,
      size: ResumeFile.size,
    },
    extractedText,
    extractedLinks,
    extractedAt: new Date(),
  },

  SelfDescription: optimizedSelfDescription,
  jobDescription: optimizedJobDescription,

  reportTitle: InterviewReportByAi.reportTitle?.trim() || "Interview Report",
  targetRole: InterviewReportByAi.targetRole?.trim() || "Not specified",
  resumeTitle: InterviewReportByAi.resumeTitle?.trim() || ResumeFile.originalname,
});
    emitProcessingCompleted(userId, operationId);
    return res.status(201).json({
      msg: "Report Created Successfully",
      InterviewReportGenerated,
    });
  } catch (err) {
    const geminiResponse = getGeminiRequestErrorResponse(err);
    emitProcessingFailed(
      userId,
      operationId,
      geminiResponse?.body?.msg || "Your interview report could not be generated.",
    );
    if (geminiResponse) {
      return res.status(geminiResponse.status).json(geminiResponse.body);
    }
    return res.status(500).json({
      msg: "internal Server Err",
      error: err.message,
    });
  }
}

async function GetAllReports(req, res) {
  try {
    const AllReports = await InterviewReportModel.find({ user: req.user.id })
      .select("reportTitle targetRole resumeTitle jobDescription createdAt readiness.OverallScore")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      msg: "All Reports Found",
      AllReports,
    });
  } catch (err) {
    return res.status(500).json({
      msg: "internal Server Err",
      error: err.message,
    });
  }
}

async function GetAiLibrary(req, res) {
  try {
    const userFilter = { user: req.user.id };
    const [generatedResumes, projectAnalyses] = await Promise.all([
      GenerateAiResumeModel.find(userFilter)
        .select("report fileName contentType generatedAt")
        .lean(),
      getProjectAnalysesWithIds(req.user.id),
    ]);
    const reportIds = [
      ...new Set([
        ...generatedResumes.map((resume) => String(resume.report)),
        ...projectAnalyses.map((analysis) => String(analysis.report)),
      ]),
    ];
    const reports = await InterviewReportModel.find({
      ...userFilter,
      _id: { $in: reportIds },
    })
      .select("reportTitle targetRole resumeTitle createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      AiLibrary: {
        reports,
        generatedResumes,
        projectAnalyses,
      },
    });
  } catch (err) {
    return res.status(500).json({
      msg: "internal Server Err",
      error: err.message,
    });
  }
}

async function GetReportById(req, res) {
  try {
    const { reportId } = req.params;
    const Report = await InterviewReportModel.findOne({ _id: reportId, user: req.user.id })
      .select("reportTitle targetRole resumeTitle jobDescription SelfDescription createdAt readiness companyReadiness roadmap skillGaps technicalQuestions behavioralQuestions preparationIdeas");

    if (!Report) {
      return res.status(404).json({
        msg: "Report Not Found",
      });
    }

    return res.status(200).json({
      msg: "Report Found",
      Report,
    });
  } catch (err) {
    return res.status(500).json({
      msg: "internal Server Err",
      error: err.message,
    });
  }
}

async function UpdateReportMetadata(req, res) {
  try {
    const { reportId } = req.params;
    const fields = ["reportTitle", "targetRole", "resumeTitle"];
    const metadata = {};

    for (const field of fields) {
      if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
        return res.status(400).json({ msg: `${field} is required` });
      }
      metadata[field] = req.body[field].trim();
    }

    const Report = await InterviewReportModel.findOne({ _id: reportId, user: req.user.id });
    if (!Report) {
      return res.status(404).json({ msg: "Report Not Found" });
    }

    Object.assign(Report, metadata);
    await Report.save();

    return res.status(200).json({
      msg: "Report metadata updated",
      Report,
    });
  } catch (err) {
    return res.status(500).json({
      msg: "internal Server Err",
      error: err.message,
    });
  }
}

export default {
  GenerateInterviewReport,
  GetAllReports,
  GetAiLibrary,
  GetReportById,
  UpdateReportMetadata,
};