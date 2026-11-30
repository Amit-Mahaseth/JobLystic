import { useCallback, useContext } from "react";
import { InterviewContext } from '../Interview.Context.js'
import { GenerateInterviewReport, GetAllReports, GetReportById, UpdateReportMetadata, AnalyzeResumeProjects, GetAvailableProjects, GetResumeProjectAnalysis, AiGeneratedResumePdf } from '../Services/report.api.js'
import { useEffect } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useProcessing } from '../../../contexts/Processing.Context.jsx'

/**
 * Extracts error message from Axios response or falls back to default message.
 *
 * @param {any} err - Error object thrown by Axios request.
 * @param {string} fallback - Default fallback error message.
 * @returns {string} User-friendly error message.
 */
const getErrorMessage = (err, fallback) => {
  const responseData = err.response?.data
  const message =
    responseData?.msg ||
    responseData?.error ||
    responseData?.errors?.[0]?.msg

  if (responseData?.code === 'GEMINI_QUOTA_EXHAUSTED') {
    const retrySeconds = Number(responseData.retryAfterSeconds)
    return Number.isFinite(retrySeconds) && retrySeconds > 0
      ? `${message || 'Gemini quota is temporarily exhausted.'} Try again in about ${retrySeconds} seconds.`
      : message || 'Gemini quota is temporarily exhausted. Please try again later.'
  }

  return message || fallback
}

/**
 * Custom hook providing state and handlers for generating, fetching, and analyzing AI interview reports.
 *
 * @returns {{
 *   report: Object|null,
 *   reports: Array<Object>,
 *   loading: boolean,
 *   AnalysisProject: Object|null,
 *   HandleGenerateReport: function({ resume: File, jobDescription: string, SelfDescription: string }): Promise<{ success: boolean, reportId?: string, message?: string }>,
 *   HandleGetAllReports: function(): Promise<{ success: boolean, reports?: Array<Object>, message?: string }>,
 *   HandleGetReportById: function(string): Promise<{ success: boolean, message?: string }|void>,
 *   HandleAiGeneratedResumePdf: function(string, string): Promise<{ success: boolean, pdfBlob?: Blob, message?: string, retryAfterSeconds?: number }>,
 *   HandleGetAvailableProjects: function(string): Promise<{ success: boolean, projects?: Array<Object>, message?: string }>,
 *   HandleProjectAnalysisReport: function(string, string, "github"|"deployed"): Promise<{ success: boolean, project?: Object, cached?: boolean, message?: string }|void>
 * }}
 */
export const UseAiReport = () => {
  const { reportId } = useParams()
  const { pathname } = useLocation()

  const context = useContext(InterviewContext)
  const { runWithProcessing } = useProcessing()
  const {
    Report: report,
    setReport,
    Reports: reports,
    setReports,
    AnalysisProject,
    setAnalysisProject,
    loading,
    setloading: setLoading,
  } = context

  const HandleGenerateReport = async ({ resume, jobDescription, SelfDescription }) => {
    const result = await runWithProcessing(
      'Analyzing your resume',
      'Extracting your resume and comparing it with the target role.',
      async (operationId) => {
        try {
          const data = await GenerateInterviewReport({
            resume,
            jobDescription,
            SelfDescription,
            operationId,
          })
          setReport(data)
          return { success: true, reportId: data?._id }
        } catch (err) {
          console.error("Failed to generate interview report:", err);
          return {
            success: false,
            message: getErrorMessage(err, "Failed to generate interview report")
          };
        }
      },
      { kind: 'resume-analysis' },
    )
    return result || {
      success: false,
      message: 'Another AI operation is already in progress. Please wait for it to finish.',
    }
  }

  const HandleGetAllReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await GetAllReports()
      setReports(data)
      return { success: true, reports: data }
    } catch (err) {
      console.error("Failed to fetch all reports:", err);
      return {
        success: false,
        message: getErrorMessage(err, "Failed to fetch all reports")
      };
    } finally {
      setLoading(false)
    }
  }, [setLoading, setReports])

  const HandleGetReportById = useCallback(async (reportId) => {
    setLoading(true)
    try {
      const data = await GetReportById(reportId)
      setReport(data)
    } catch (err) {
      console.error("Failed to fetch report by ID:", err);
      return {
        success: false,
        message: getErrorMessage(err, "Failed to fetch report by ID")
      };
    } finally {
      setLoading(false)
    }
  }, [setLoading, setReport])

  const HandleUpdateReportMetadata = async (reportId, metadata) => {
    try {
      const updatedReport = await UpdateReportMetadata(reportId, metadata)
      setReport(updatedReport)
      setReports((currentReports) => currentReports.map((item) =>
        item._id === updatedReport._id ? { ...item, ...metadata } : item,
      ))
      return { success: true }
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(err, "Failed to update report details"),
      }
    }
  }

  const HandleAiGeneratedResumePdf = async (reportId, CompanyName) => {
    const companyName = typeof CompanyName === 'string' ? CompanyName.trim() : ''
    const result = await runWithProcessing(
      'Building your tailored resume',
      companyName
        ? `Preparing a role-focused PDF for ${companyName}.`
        : 'Preparing a role-focused resume PDF.',
      async (operationId) => {
        try {
          const pdfBlob = await AiGeneratedResumePdf(reportId, companyName, operationId)
          return { success: true, pdfBlob }
        } catch (err) {
          console.error("Failed to generate AI resume PDF:", err);
          const retryAfterSeconds = Number(err?.response?.data?.retryAfterSeconds)
          return {
            success: false,
            message: getErrorMessage(err, "Failed to generate AI resume PDF"),
            ...(Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
              ? { retryAfterSeconds }
              : {}),
          };
        }
      },
      {
        kind: 'resume-builder',
        context: { companyName },
      },
    )
    return result || {
      success: false,
      message: 'Another AI operation is already in progress. Please wait for it to finish.',
    }
  }

  const HandleGetAvailableProjects = useCallback(async (reportId) => {
    const result = await runWithProcessing(
      'Finding projects in your resume',
      'Matching resume project names with the available repository and deployment links.',
      async (operationId) => {
        try {
          const data = await GetAvailableProjects(reportId, operationId)
          return { success: true, projects: data.projects || [] }
        } catch (err) {
          console.error("Failed to find available resume projects:", err);
          return {
            success: false,
            message: getErrorMessage(err, "Failed to find available resume projects")
          };
        }
      },
      { kind: 'project-analysis', phase: 'discovery' },
    )
    return result || {
      success: false,
      message: 'Another AI operation is already in progress. Please wait for it to finish.',
    }
  }, [runWithProcessing])

  const HandleProjectAnalysisReport = async (reportId, projectName, source) => {
    const result = await runWithProcessing(
      `Reviewing ${projectName}`,
      `Reviewing the ${source === 'github' ? 'GitHub repository' : 'deployed site'} evidence linked in your resume.`,
      async (operationId) => {
        try {
          const data = await AnalyzeResumeProjects(reportId, projectName, source, operationId)
          const analyzedProject = data.AnalyzedProject
          if (!analyzedProject) {
            throw new Error('The project analysis response did not contain a result.')
          }

          setAnalysisProject((currentProjects) => {
            const projects = currentProjects || []
            const index = projects.findIndex(
              (project) => project.ProjectName?.toLowerCase() === analyzedProject.ProjectName?.toLowerCase(),
            )
            if (index < 0) {
              return [...projects, analyzedProject]
            }

            return projects.map((project, projectIndex) => projectIndex === index
              ? {
                  ...project,
                  ...analyzedProject,
                  Github: analyzedProject.Github ?? project.Github,
                  Deployed: analyzedProject.Deployed ?? project.Deployed,
                  errors: analyzedProject.errors ?? project.errors ?? [],
                }
              : project)
          })

          return {
            success: true,
            project: analyzedProject,
            cached: data.cached === true,
          }
        } catch (err) {
          console.error("Failed to analyze resume projects:", err);
          return {
            success: false,
            message: getErrorMessage(err, "Failed to analyze resume projects")
          };
        }
      },
      {
        kind: 'project-analysis',
        phase: 'review',
        context: { projectName, source },
      },
    )
    return result || {
      success: false,
      message: 'Another AI operation is already in progress. Please wait for it to finish.',
    }
  }

  const HandleGetProjectAnalysis = useCallback(async (reportId) => {
    try {
      const data = await GetResumeProjectAnalysis(reportId)
      setAnalysisProject(data.projects || [])
      return {
        success: true,
        analyzed: data.analyzed,
        projects: data.projects || [],
      }
    } catch (err) {
      console.error("Failed to fetch saved project analysis:", err);
      return {
        success: false,
        message: getErrorMessage(err, "Failed to fetch saved project analysis"),
      };
    }
  }, [setAnalysisProject])

  useEffect(() => {
    if (reportId) {
      if (report?._id === reportId) return
      HandleGetReportById(reportId)
      return
    }

    if (!pathname.startsWith('/interview-report') || report?._id) return

    let cancelled = false
    const LoadLatestReport = async () => {
      const result = await HandleGetAllReports()
      const latestReportId = result?.reports?.[0]?._id
      if (!cancelled && latestReportId) {
        await HandleGetReportById(latestReportId)
      }
    }

    LoadLatestReport()
    return () => {
      cancelled = true
    }
  }, [reportId, pathname, report?._id, HandleGetAllReports, HandleGetReportById])

  return {
    report,
    reports,
    loading,
    AnalysisProject,
    HandleGenerateReport,
    HandleGetAllReports,
    HandleGetReportById,
    HandleUpdateReportMetadata,
    HandleAiGeneratedResumePdf,
    HandleGetAvailableProjects,
    HandleProjectAnalysisReport,
    HandleGetProjectAnalysis
  }
}
