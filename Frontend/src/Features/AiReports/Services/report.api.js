import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_AI_API_URL || (
    import.meta.env.DEV
      ? 'http://localhost:3002/api/report'
      : 'https://genai-ai.onrender.com/api/report'
  ),
  withCredentials: true,
})

let aiAccessToken = null

export const SetAiAccessToken = (token) => {
  aiAccessToken = token
}

API.interceptors.request.use((config) => {
  if (aiAccessToken) {
    config.headers.Authorization = `Bearer ${aiAccessToken}`
  }
  return config
})

API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const responseData = error.response?.data
    if (typeof Blob !== 'undefined' && responseData instanceof Blob) {
      const bodyText = await responseData.text()
      try {
        error.response.data = JSON.parse(bodyText)
      } catch {
        error.response.data = null
      }
    }
    return Promise.reject(error)
  },
)

/**
 * Sends candidate resume file and target job details to generate an interview report.
 *
 * @param {Object} params - Report generation parameters.
 * @param {File} params.resume - PDF resume file object.
 * @param {string} params.jobDescription - Target job description text.
 * @param {string} params.SelfDescription - Candidate's self-description.
 * @param {string} params.operationId - Client-generated processing operation UUID.
 * @returns {Promise<Object>} The generated interview report object.
 */

export const GenerateInterviewReport = async ({
  resume,
  jobDescription,
  SelfDescription,
  operationId
}) => {
  const formData = new FormData()

  formData.append("resume", resume)
  formData.append("jobDescription", jobDescription)
  formData.append("SelfDescription", SelfDescription)

  const response = await API.post(
    "/interview-report",
    formData,
    {
      headers: {
        'x-operation-id': operationId
      }
    }
  )

  return response.data.InterviewReportGenerated
}


/**
 * Retrieves all saved interview reports for the currently authenticated user.
 *
 * @returns {Promise<Array<Object>>} List of interview reports summary.
 */
export const GetAllReports = async () => {
  const response = await API.get("/all-reports")
  return response.data.AllReports
}

export const GetAiLibrary = async () => {
  const response = await API.get("/ai-library")
  return response.data.AiLibrary
}

export const GetProjectAnalysisById = async (projectId) => {
  const response = await API.get(`/projects/${projectId}`)
  return response.data
}

/**
 * Retrieves a detailed interview report by its ID.
 *
 * @param {string} reportId - MongoDB ObjectId string of the report.
 * @returns {Promise<Object>} Detailed report data.
 */
export const GetReportById = async (reportId) => {
  const response = await API.get(`/report/${reportId}`)
  return response.data.Report
}

export const UpdateReportMetadata = async (reportId, metadata) => {
  const response = await API.patch(`/report/${reportId}/metadata`, metadata)
  return response.data.Report
}

/**
 * Triggers PDF resume generation on the server and retrieves binary blob response.
 *
 * @param {string} reportId - MongoDB ObjectId string of the report.
 * @param {string} CompanyName - Company the resume should be tailored for.
 * @returns {Promise<Blob>} Raw binary PDF blob data.
 */
export const AiGeneratedResumePdf = async (reportId, CompanyName, operationId) => {
  const response = await API.post(
    `/resume/pdf/${reportId}`,
    { CompanyName },
    {
      responseType: 'blob',
      headers: { 'x-operation-id': operationId },
    },
  )
  return response.data
}

export const GetGeneratedResumePdf = async (reportId) => {
  const response = await API.get(`/resume/pdf/${reportId}`, { responseType: 'blob' })
  return response.data
}

/**
 * Finds resume projects and matches them with available repository or deployment links.
 *
 * @param {string} reportId - MongoDB ObjectId string of the report.
 * @returns {Promise<Object>} The available project list and total count.
 * @throws {Error} If API call fails.
 */
export const GetAvailableProjects = async (reportId, operationId) => {
  const response = await API.get(`/${reportId}/available-projects`, {
    headers: { 'x-operation-id': operationId },
  })
  return response.data
}

/**
 * Analyzes one resume project from a selected source.
 *
 * @param {string} reportId - MongoDB ObjectId string of the report.
 * @param {string} projectName - Project name found in the resume.
 * @param {"github"|"deployed"} source - Evidence source to analyze.
 * @returns {Promise<Object>} The analyzed project and cache status.
 */
export const AnalyzeResumeProjects = async (reportId, projectName, source, operationId) => {
  const response = await API.post(`/${reportId}/analyze-projects`, {
    projectName,
    source,
  }, {
    headers: { 'x-operation-id': operationId },
  })
  return response.data
}

export const GetResumeProjectAnalysis = async (reportId) => {
  const response = await API.get(`/${reportId}/analyze-projects`)
  return {
    ...response.data.AnalyzedProject,
    analyzed: response.data.analyzed,
  }
}
