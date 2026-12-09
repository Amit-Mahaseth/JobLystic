import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { after, before, mock, test } from "node:test"
import {
  GeminiNetworkError,
  GeminiQuotaError,
} from "../src/services/GeminiRequest.js"

process.env.JWT_SECRET = "local-test-secret"
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/jobltest"
process.env.GEMINI_API_KEY = "local-test-key"
process.env.GITHUB_API = "local-test-key"
process.env.FIRECRAWL_API = "local-test-key"

const calls = {
  report: null,
  reportCalls: 0,
  reportError: null,
  projectError: null,
  projectResume: null,
  projectAnalysisCalls: 0,
  projectErrors: [],
  availableProjectCalls: 0,
  resumeOptions: null,
  companyName: null,
  companyResearchCalls: 0,
  researchError: null,
  resumeGenerations: 0,
  resumeDelay: 0,
  resumeError: null,
}
const processingEvents = []

const generatedReport = {
  reportTitle: "Test report",
  targetRole: "Engineer",
  resumeTitle: "Candidate",
  technicalQuestions: [{ question: "How?", intention: "Assess", answer: "Explain." }],
  behavioralQuestions: [{ question: "When?", intention: "Assess", answer: "Describe." }],
  skillGaps: [{
    skill: "Testing",
    severity: "medium",
    currentLevel: 60,
    requiredLevel: 80,
    importance: 4,
    reason: "Role requires testing experience.",
    evidence: ["Resume"],
    missingConcepts: ["Mocks"],
    recommendedActions: ["Practice"],
    confidence: 0.9,
  }],
  preparationIdeas: [{ day: 1, focus: "Testing", skill: "Testing", tasks: ["Write tests"] }],
  roadmap: [{
    title: "Test project",
    description: "Add a test suite.",
    type: "practice",
    estimatedMinutes: 45,
    status: "pending",
    completedAt: null,
  }],
  readiness: {
    OverallScore: 80,
    levels: "Intermediate",
    dimensions: [{
      name: "roleAlignment",
      score: 80,
      weight: 25,
      explanation: "Relevant experience.",
    }],
    strengths: ["Communication"],
    priorityAreas: ["Testing"],
    assessmentCoverage: 80,
  },
  companyReadiness: [{
    companyType: "startup",
    readinessScore: 80,
    status: "developing",
    strengths: ["Ownership"],
    skillGaps: ["Testing"],
    recommendedFocus: ["Practice"],
    assessmentCoverage: 80,
    explanation: "Good baseline.",
  }],
}

mock.module("../src/services/Report/AnalyzeReport.Service.js", {
  exports: {
    InterviewReport: async (input) => {
      calls.report = input
      calls.reportCalls += 1
      if (calls.reportError) {
        throw calls.reportError
      }
      return generatedReport
    },
  },
})
mock.module("../src/services/ProjectAnalyze/ProjectAnalyze.Service.js", {
  exports: {
    getAvailableProjects: async () => {
      calls.availableProjectCalls += 1
      return [{ name: "Sample", githubUrl: null, deployedUrl: null }]
    },
    analyzeSingleProject: async (resume, _links, projectName, source) => {
      calls.projectAnalysisCalls += 1
      calls.projectResume = resume
      if (calls.projectError) throw calls.projectError
      return source === "github"
        ? {
            ProjectName: projectName,
            Github: { ProjectName: projectName, repositories: [] },
            errors: calls.projectErrors,
          }
        : {
            ProjectName: projectName,
            Deployed: { url: "https://sample.example" },
            errors: calls.projectErrors,
          }
      }
  },
})
mock.module("../src/services/Report/OptimizeResume.Service.js", {
  exports: {
    default: async (text) => text,
  },
})
mock.module("../src/services/Report/OptimizeReportInputs.Service.js", {
  exports: {
    default: async ({ selfDescription, jobDescription }) => ({
      optimizedSelfDescription: selfDescription,
      optimizedJobDescription: jobDescription,
    }),
  },
})
mock.module("../src/services/CompanyResearch/CompanyResearch.Service.js", {
  exports: {
    ResearchCompany: async ({ companyName }) => {
      calls.companyName = companyName
      calls.companyResearchCalls += 1
      if (calls.researchError) {
        throw calls.researchError
      }
      return { companyName }
    },
  },
})
mock.module("../src/services/AiResume/GenerateResumePdf.Service.js", {
  exports: {
    generateResumePdf: async (options) => {
      calls.resumeOptions = options
      calls.resumeGenerations += 1
      if (calls.resumeDelay) {
        await new Promise((resolve) => setTimeout(resolve, calls.resumeDelay))
      }
      if (calls.resumeError) {
        throw calls.resumeError
      }
      return Buffer.from("%PDF-test")
    },
  },
})
mock.module("pdf-parse", {
  exports: {
    PDFParse: class {
      async getText() {
        return { text: "Candidate resume text" }
      }

      async getInfo() {
        return {
          pages: [{
            pageNumber: 1,
            links: [{
              text: "GitHub profile",
              url: "https://github.com/candidate",
            }],
          }],
        }
      }

      async destroy() {}
    },
  },
})
mock.module("express-rate-limit", {
  exports: {
    default: () => (_req, _res, next) => next(),
  },
})
const operationIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
mock.module("../src/services/socket.service.js", {
  exports: {
    isValidOperationId: (operationId) =>
      typeof operationId === "string" && operationIdPattern.test(operationId),
    emitProcessingProgress: (userId, operationId, message) => {
      processingEvents.push({ event: "processing:progress", userId, operationId, message })
    },
    emitProcessingCompleted: (userId, operationId) => {
      processingEvents.push({ event: "processing:completed", userId, operationId })
    },
    emitProcessingFailed: (userId, operationId, message) => {
      processingEvents.push({ event: "processing:failed", userId, operationId, message })
    },
  },
})

const [{ default: app }, mongoose, { default: jwt }, models] = await Promise.all([
  import("../src/app.js"),
  import("mongoose"),
  import("jsonwebtoken"),
  Promise.all([
    import("../src/models/Report.model.js"),
    import("../src/models/AnalyzeProject.model.js"),
    import("../src/models/GenerateAiResume.model.js"),
  ]),
])
const [InterviewReportModel, AnalyzeProjectModel, GenerateAiResumeModel] = models.map(
  (module) => module.default,
)

const userId = new mongoose.Types.ObjectId()
const reportId = new mongoose.Types.ObjectId()
const reports = []
const projectAnalyses = []
const generatedResumes = []
let server
let baseUrl

const idString = (value) => String(value?._id ?? value)
const matches = (document, filter) =>
  Object.entries(filter).every(([key, value]) => {
    if (value && Array.isArray(value.$in)) {
      return value.$in.some((candidate) => idString(document[key]) === idString(candidate))
    }
    if (key === "projects" && value && "$exists" in value) {
      return (!value.$exists || Array.isArray(document.projects)) &&
        (!("$ne" in value) || document.projects?.length !== value.$ne.length)
    }
    if (key === "projects._id") {
      return document.projects?.some((project) => idString(project._id) === idString(value))
    }
    return idString(document[key]) === idString(value)
  })

function query(value) {
  return {
    select() {
      return this
    },
    sort() {
      return this
    },
    lean() {
      return Promise.resolve(value)
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
  }
}

function upsert(collection, filter, update) {
  let document = collection.find((item) => matches(item, filter))
  const values = update.$set || update
  if (!document) {
    document = { _id: new mongoose.Types.ObjectId() }
    collection.push(document)
  }
  Object.assign(document, values)
  return document
}

InterviewReportModel.create = async (data) => {
  const document = new InterviewReportModel(data)
  await document.validate()
  const report = {
    ...document.toObject(),
    _id: reportId,
    createdAt: new Date(),
    updatedAt: new Date(),
    save: async () => {},
  }
  reports.push(report)
  return report
}
InterviewReportModel.find = (filter) => query(reports.filter((report) => matches(report, filter)))
InterviewReportModel.findOne = (filter) => query(reports.find((report) => matches(report, filter)) || null)

AnalyzeProjectModel.find = (filter) =>
  query(projectAnalyses.filter((analysis) => matches(analysis, filter)))
AnalyzeProjectModel.findOne = (filter) =>
  query(projectAnalyses.find((analysis) => matches(analysis, filter)) || null)
AnalyzeProjectModel.findOneAndUpdate = async (filter, update) =>
  upsert(projectAnalyses, filter, update)
AnalyzeProjectModel.collection.bulkWrite = async (operations) => {
  let modifiedCount = 0
  for (const { updateOne } of operations) {
    const analysis = projectAnalyses.find(
      (item) => idString(item._id) === idString(updateOne.filter._id),
    )
    const path = Object.keys(updateOne.update.$set)[0]
    const [, index] = path.match(/^projects\.(\d+)\._id$/) || []
    if (analysis?.projects?.[index] && !analysis.projects[index]._id) {
      analysis.projects[index]._id = updateOne.update.$set[path]
      modifiedCount += 1
    }
  }
  return { modifiedCount }
}
AnalyzeProjectModel.prototype.save = async function saveAnalysis() {
  const document = this.toObject()
  document.projects.forEach((project) => {
    if (!project._id) project._id = new mongoose.Types.ObjectId()
  })
  let savedDocument = projectAnalyses.find(
    (analysis) => idString(analysis.report) === idString(document.report),
  )
  if (savedDocument) {
    Object.assign(savedDocument, document)
  } else {
    savedDocument = { ...document, _id: this._id }
    projectAnalyses.push(savedDocument)
  }
  savedDocument.save = async function save() {
    this.projects?.forEach((project) => {
      if (!project._id) project._id = new mongoose.Types.ObjectId()
    })
    return this
  }
  return savedDocument
}

GenerateAiResumeModel.find = (filter) =>
  query(generatedResumes.filter((resume) => matches(resume, filter)))
GenerateAiResumeModel.findOne = (filter) =>
  query(generatedResumes.find((resume) => matches(resume, filter)) || null)
GenerateAiResumeModel.findOneAndUpdate = async (filter, update) =>
  upsert(generatedResumes, filter, update)

function authCookie() {
  const token = jwt.sign({ id: String(userId), email: "person@example.com" }, process.env.JWT_SECRET)
  return `token=${token}`
}

async function request(path, options = {}) {
  const { operationId = randomUUID(), ...fetchOptions } = options
  return fetch(`${baseUrl}${path}`, {
    ...fetchOptions,
    headers: {
      cookie: authCookie(),
      "x-operation-id": operationId,
      ...fetchOptions.headers,
    },
  })
}

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once("listening", resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  mock.restoreAll()
})

test("report generation stores only interview fields and validates PDF input", async () => {
  const operationId = randomUUID()
  const form = new FormData()
  form.append("resume", new Blob(["test"], { type: "application/pdf" }), "resume.pdf")
  form.append("jobDescription", "Engineer role")
  form.append("SelfDescription", "Candidate background")

  const response = await request("/api/report/interview-report", {
    method: "POST",
    body: form,
    operationId,
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(calls.report.resume, "Candidate resume text")
  assert.equal(calls.report.jobDescription, "Engineer role")
  assert.equal(body.InterviewReportGenerated.reportTitle, "Test report")
  assert.equal(typeof reports[0].resume, "object")
  assert.equal(reports[0].resume.extractedText, "Candidate resume text")
  assert.deepEqual(reports[0].resume.extractedLinks, [{
    name: "GitHub profile",
    url: "https://github.com/candidate",
    type: "github-profile",
    projectName: null,
    pageNumber: 1,
  }])
  assert.equal(reports[0].resume.extractionVersion, 2)
  assert.equal(Object.hasOwn(reports[0], "ProjectAnalysis"), false)
  assert.equal(Object.hasOwn(reports[0], "AiGeneratedResume"), false)
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:completed" &&
    event.userId === String(userId) &&
    event.operationId === operationId
  ))

  const duplicateForm = new FormData()
  duplicateForm.append("resume", new Blob(["test"], { type: "application/pdf" }), "resume.pdf")
  duplicateForm.append("jobDescription", "Engineer role")
  duplicateForm.append("SelfDescription", "Candidate background")
  const duplicateResponse = await request("/api/report/interview-report", {
    method: "POST",
    body: duplicateForm,
  })
  assert.equal(duplicateResponse.status, 200)
  assert.equal(reports.length, 1)
  assert.equal(calls.reportCalls, 1)

  calls.reportError = new GeminiQuotaError(8, new Error("RESOURCE_EXHAUSTED"))
  const failedReportOperationId = randomUUID()
  const quotaForm = new FormData()
  quotaForm.append("resume", new Blob(["test"], { type: "application/pdf" }), "resume.pdf")
  quotaForm.append("jobDescription", "Different engineer role")
  quotaForm.append("SelfDescription", "Candidate background")
  const quotaResponse = await request("/api/report/interview-report", {
    method: "POST",
    body: quotaForm,
    operationId: failedReportOperationId,
  })
  const quotaBody = await quotaResponse.json()
  calls.reportError = null
  assert.equal(quotaResponse.status, 429)
  assert.equal(quotaBody.code, "GEMINI_QUOTA_EXHAUSTED")
  assert.equal(quotaBody.retryAfterSeconds, 8)
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:failed" &&
    event.operationId === failedReportOperationId
  ))

  const invalidForm = new FormData()
  invalidForm.append("resume", new Blob(["not pdf"], { type: "text/plain" }), "resume.txt")
  const invalidResponse = await request("/api/report/interview-report", {
    method: "POST",
    body: invalidForm,
  })
  assert.equal(invalidResponse.status, 400)
  assert.equal((await invalidResponse.json()).msg, "Resume must be a PDF file")

  const invalidOperationResponse = await request("/api/report/interview-report", {
    method: "POST",
    body: invalidForm,
    operationId: "invalid-operation-id",
  })
  assert.equal(invalidOperationResponse.status, 400)
  assert.equal((await invalidOperationResponse.json()).msg, "A valid operation ID is required")
})

test("project analysis saves to its own collection and can be retrieved", async () => {
  const invalidDiscoveryOperation = await request(`/api/report/${reportId}/available-projects`, {
    operationId: "invalid-operation-id",
  })
  assert.equal(invalidDiscoveryOperation.status, 400)

  const discoveryOperationId = randomUUID()
  const availableProjectsResponse = await request(`/api/report/${reportId}/available-projects`, {
    operationId: discoveryOperationId,
  })
  assert.equal(availableProjectsResponse.status, 200)
  const cachedProjectsResponse = await request(`/api/report/${reportId}/available-projects`)
  assert.equal(cachedProjectsResponse.status, 200)
  assert.equal(calls.availableProjectCalls, 1)

  const githubOperationId = randomUUID()
  const response = await request(`/api/report/${reportId}/analyze-projects`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectName: "Sample", source: "github" }),
    operationId: githubOperationId,
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(calls.projectResume, "Candidate resume text")
  assert.equal(projectAnalyses.length, 1)
  assert.equal(idString(projectAnalyses[0].report), String(reportId))
  assert.equal(idString(projectAnalyses[0].user), String(userId))
  assert.equal(projectAnalyses[0].projects[0].ProjectName, "Sample")
  assert.equal(body.AnalyzedProject.ProjectName, "Sample")
  assert.ok(projectAnalyses[0].projects[0]._id)
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:completed" &&
    event.userId === String(userId) &&
    event.operationId === githubOperationId
  ))

  const deployedOperationId = randomUUID()
  const deployedResponse = await request(`/api/report/${reportId}/analyze-projects`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectName: "Sample", source: "deployed" }),
    operationId: deployedOperationId,
  })
  assert.equal(deployedResponse.status, 200)
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:completed" &&
    event.operationId === deployedOperationId
  ))

  projectAnalyses[0].projects.find((project) => project.ProjectName === "Sample").errors = [{
    source: "Lighthouse (mobile)",
    message: "The mobile audit could not be completed.",
  }]
  const analysisCallsBeforeRetry = calls.projectAnalysisCalls
  const retryResponse = await request(`/api/report/${reportId}/analyze-projects`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectName: "Sample", source: "deployed" }),
  })
  const retryBody = await retryResponse.json()
  assert.equal(retryResponse.status, 200)
  assert.equal(retryBody.cached, false)
  assert.equal(calls.projectAnalysisCalls, analysisCallsBeforeRetry + 1)

  const failedProjectOperationId = randomUUID()
  calls.projectError = new Error("Repository analysis failed")
  const failedProjectResponse = await request(`/api/report/${reportId}/analyze-projects`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectName: "Failing project", source: "github" }),
    operationId: failedProjectOperationId,
  })
  calls.projectError = null
  assert.equal(failedProjectResponse.status, 500)
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:failed" &&
    event.operationId === failedProjectOperationId
  ))

  const readResponse = await request(`/api/report/${reportId}/analyze-projects`)
  const readBody = await readResponse.json()
  assert.equal(readResponse.status, 200)
  assert.equal(readBody.analyzed, true)
  assert.equal(readBody.AnalyzedProject.totalProjects, 1)

  const projectId = idString(projectAnalyses[0].projects[0]._id)
  const detailResponse = await request(`/api/report/projects/${projectId}`)
  const detailBody = await detailResponse.json()
  assert.equal(detailResponse.status, 200)
  assert.equal(idString(detailBody.Project._id), projectId)
  assert.equal(detailBody.Project.ProjectName, "Sample")

  const invalidIdResponse = await request("/api/report/projects/not-an-object-id")
  assert.equal(invalidIdResponse.status, 400)

  const anotherUserId = new mongoose.Types.ObjectId()
  const otherToken = jwt.sign(
    { id: String(anotherUserId), email: "other@example.com" },
    process.env.JWT_SECRET,
  )
  const otherUserResponse = await fetch(`${baseUrl}/api/report/projects/${projectId}`, {
    headers: { cookie: `token=${otherToken}` },
  })
  assert.equal(otherUserResponse.status, 404)
})

test("project analysis rejects missing or invalid extracted resume text", async () => {
  const savedResume = reports[0].resume
  calls.projectResume = null

  try {
    for (const extractedText of [undefined, 42, "  "]) {
      reports[0].resume = { ...savedResume, extractedText }
      const response = await request(`/api/report/${reportId}/analyze-projects`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectName: "Sample", source: "github" }),
      })
      const body = await response.json()

      assert.equal(response.status, 400)
      assert.equal(body.msg, "Resume text not found")
    }

    reports[0].resume = undefined
    const response = await request(`/api/report/${reportId}/analyze-projects`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectName: "Sample", source: "github" }),
    })
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.equal(body.msg, "Resume text not found")
    assert.equal(calls.projectResume, null)
  } finally {
    reports[0].resume = savedResume
  }
})

test("generated PDF saves separately, downloads, and appears in AI library", async () => {
  const invalidResumeOperation = await request(`/api/report/resume/pdf/${reportId}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ CompanyName: "Example Corp" }),
    operationId: "invalid-operation-id",
  })
  assert.equal(invalidResumeOperation.status, 400)

  const resumeOperationId = randomUUID()
  const response = await request(`/api/report/resume/pdf/${reportId}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ CompanyName: "Example Corp" }),
    operationId: resumeOperationId,
  })

  assert.equal(response.status, 200)
  assert.equal(response.headers.get("content-type"), "application/pdf")
  assert.equal(calls.companyName, "Example Corp")
  assert.equal(calls.resumeOptions.resume, "Candidate resume text")
  assert.deepEqual(calls.resumeOptions.companyResearch, { companyName: "Example Corp" })
  assert.equal(generatedResumes.length, 1)
  assert.equal(idString(generatedResumes[0].report), String(reportId))
  assert.equal(idString(generatedResumes[0].user), String(userId))
  assert.deepEqual(generatedResumes[0].data, Buffer.from("%PDF-test"))
  assert.ok(processingEvents.some((event) =>
    event.event === "processing:completed" &&
    event.userId === String(userId) &&
    event.operationId === resumeOperationId
  ))

  const cachedResumeResponse = await request(`/api/report/resume/pdf/${reportId}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ CompanyName: "Example Corp" }),
  })
  assert.equal(cachedResumeResponse.status, 200)
  assert.equal(calls.resumeGenerations, 1)

  const changedCompanyResponse = await request(`/api/report/resume/pdf/${reportId}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ CompanyName: "Another Corp" }),
  })
  assert.equal(changedCompanyResponse.status, 200)
  assert.equal(calls.resumeGenerations, 2)

  const researchCallsBefore = calls.companyResearchCalls
  const generationsBefore = calls.resumeGenerations
  calls.resumeDelay = 50
  const concurrentOptions = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ CompanyName: "Concurrent Corp" }),
  }
  const concurrentResponses = await Promise.all([
    request(`/api/report/resume/pdf/${reportId}`, concurrentOptions),
    request(`/api/report/resume/pdf/${reportId}`, concurrentOptions),
  ])
  calls.resumeDelay = 0
  assert.deepEqual(concurrentResponses.map((response) => response.status), [200, 200])
  assert.equal(calls.resumeGenerations, generationsBefore + 1)
  assert.equal(calls.companyResearchCalls, researchCallsBefore + 1)

  const downloadResponse = await request(`/api/report/resume/pdf/${reportId}`)
  assert.equal(downloadResponse.status, 200)
  assert.equal(Buffer.from(await downloadResponse.arrayBuffer()).toString(), "%PDF-test")

  delete projectAnalyses[0].projects[0]._id
  const libraryResponse = await request("/api/report/ai-library")
  const libraryBody = await libraryResponse.json()
  assert.equal(libraryResponse.status, 200)
  const library = libraryBody.AiLibrary
  assert.equal(library.generatedResumes.length, 1)
  assert.equal(library.projectAnalyses.length, 1)
  assert.equal(library.reports.length, 1)
  assert.ok(library.projectAnalyses[0].projects[0]._id)
  assert.equal(
    idString(projectAnalyses[0].projects[0]._id),
    idString(library.projectAnalyses[0].projects[0]._id),
  )
})

test("resume generation safely falls back when research provider fails and sanitizes other errors", async () => {
  calls.researchError = Object.assign(
    new Error("provider failure with private data"),
    { code: "FIRECRAWL_SEARCH_FAILED", researchType: "company" },
  )
  try {
    const researchResponse = await request(`/api/report/resume/pdf/${reportId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ CompanyName: "Research Error Corp" }),
    })
    assert.equal(researchResponse.status, 200)
    assert.equal(calls.resumeOptions.companyResearch, null)
  } finally {
    calls.researchError = null
  }

  calls.researchError = Object.assign(
    new Error("Operation buffering timed out after 10000ms"),
    { name: "MongooseError" },
  )
  try {
    const mongoResponse = await request(`/api/report/resume/pdf/${reportId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ CompanyName: "Mongo Error Corp" }),
    })
    const mongoBody = await mongoResponse.json()
    assert.equal(mongoResponse.status, 503)
    assert.equal(mongoBody.code, "MONGODB_TIMEOUT")
    assert.equal(JSON.stringify(mongoBody).includes("10000ms"), false)
  } finally {
    calls.researchError = null
  }

  calls.resumeError = Object.assign(new Error("renderer detail"), {
    code: "RESUME_PDF_GENERATION_FAILED",
    stage: "pdf_render",
    causeName: "ProtocolError",
    causeCode: "PDF_RENDER_FAILED",
  })
  const failedResumeOperationId = randomUUID()
  try {
    const pdfResponse = await request(`/api/report/resume/pdf/${reportId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ CompanyName: "PDF Error Corp" }),
      operationId: failedResumeOperationId,
    })
    const pdfBody = await pdfResponse.json()
    assert.equal(pdfResponse.status, 500)
    assert.equal(pdfBody.code, "RESUME_PDF_GENERATION_FAILED")
    assert.equal(pdfBody.reason, "Puppeteer could not render the resume to PDF.")
    assert.equal(pdfBody.stage, "pdf_render")
    assert.equal(pdfBody.cause.name, "ProtocolError")
    assert.equal(pdfBody.cause.code, "PDF_RENDER_FAILED")
    assert.equal(JSON.stringify(pdfBody).includes("renderer detail"), false)
    assert.ok(processingEvents.some((event) =>
      event.event === "processing:failed" &&
      event.operationId === failedResumeOperationId
    ))
  } finally {
    calls.resumeError = null
  }

  calls.resumeError = new GeminiNetworkError(Object.assign(
    new Error("socket hang up with private details"),
    { code: "ECONNRESET" },
  ))
  try {
    const networkResponse = await request(`/api/report/resume/pdf/${reportId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ CompanyName: "Network Error Corp" }),
    })
    const networkBody = await networkResponse.json()
    assert.equal(networkResponse.status, 502)
    assert.equal(networkBody.code, "GEMINI_SOCKET_HANG_UP")
    assert.equal(JSON.stringify(networkBody).includes("private details"), false)
  } finally {
    calls.resumeError = null
  }

  calls.resumeError = new GeminiQuotaError(3, new Error("quota"))
  try {
    const quotaResponse = await request(`/api/report/resume/pdf/${reportId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ CompanyName: "Quota Error Corp" }),
    })
    const quotaBody = await quotaResponse.json()
    assert.equal(quotaResponse.status, 429)
    assert.equal(quotaBody.code, "GEMINI_QUOTA_EXHAUSTED")
    assert.equal(quotaBody.retryAfterSeconds, 3)
  } finally {
    calls.resumeError = null
  }
})

test("report retrieval is owner-scoped and does not embed separate assets", async () => {
  const response = await request(`/api/report/report/${reportId}`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.Report.reportTitle, "Test report")
  assert.equal(Object.hasOwn(body.Report, "ProjectAnalysis"), false)
  assert.equal(Object.hasOwn(body.Report, "AiGeneratedResume"), false)

  const anotherUserId = new mongoose.Types.ObjectId()
  const otherToken = jwt.sign(
    { id: String(anotherUserId), email: "other@example.com" },
    process.env.JWT_SECRET,
  )
  const otherUserResponse = await fetch(`${baseUrl}/api/report/report/${reportId}`, {
    headers: { cookie: `token=${otherToken}` },
  })
  assert.equal(otherUserResponse.status, 404)

  const unauthorized = await fetch(`${baseUrl}/api/report/report/${reportId}`)
  assert.equal(unauthorized.status, 401)
})

test("report summaries and metadata updates preserve the report schema", async () => {
  const summariesResponse = await request("/api/report/all-reports")
  const summaries = (await summariesResponse.json()).AllReports
  assert.equal(summariesResponse.status, 200)
  assert.equal(summaries.length, 1)

  const updateResponse = await request(`/api/report/report/${reportId}/metadata`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      reportTitle: "Updated report",
      targetRole: "Senior Engineer",
      resumeTitle: "Updated resume",
    }),
  })
  const updated = (await updateResponse.json()).Report
  assert.equal(updateResponse.status, 200)
  assert.equal(updated.reportTitle, "Updated report")
  assert.equal(updated.readiness.OverallScore, 80)
  assert.equal(Object.hasOwn(updated, "ProjectAnalysis"), false)
})

test("Mongoose schemas validate required data and keep asset paths separate", async () => {
  const [ReportModel, ProjectModel, ResumeModel] = models.map((module) => module.default)
  const report = new ReportModel({
    user: userId,
    jobDescription: "Engineer role",
    resume: {
      extractedText: "Candidate resume text",
      extractedLinks: [],
    },
  })
  await assert.doesNotReject(() => report.validate())
  await assert.rejects(() =>
    new ReportModel({ user: userId, jobDescription: "Engineer role" }).validate()
  )
  assert.equal(ReportModel.schema.path("ProjectAnalysis"), undefined)
  assert.equal(ReportModel.schema.path("AiGeneratedResume"), undefined)

  const project = new ProjectModel({
    report: reportId,
    user: userId,
    projects: [{ ProjectName: "Sample" }],
  })
  await assert.doesNotReject(() => project.validate())
  await assert.rejects(() => new ProjectModel({ projects: [{ ProjectName: "Sample" }] }).validate())

  const resume = new ResumeModel({
    report: reportId,
    user: userId,
    data: Buffer.from("%PDF-test"),
  })
  await assert.doesNotReject(() => resume.validate())
  await assert.rejects(() => new ResumeModel({ report: reportId, user: userId }).validate())
})
