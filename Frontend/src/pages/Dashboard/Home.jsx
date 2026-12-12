import { Link, useLocation, useNavigate } from 'react-router-dom'
import '../../styles/home.scss'
import {UseAiReport} from '../../Features/AiReports/hook/UseAiReport.js'
import {useEffect, useState,useRef} from "react"
import {UseAuth} from '../../Features/Auth/hook/UseAuth.js'
import AiGeneratedResumeSection from '../../Features/AiReports/components/AiGeneratedResumeSection.jsx'
import ProjectAnalysisSection from '../../Features/AiReports/components/ProjectAnalysisSection.jsx'
import WorkspaceNavigation from '../../components/WorkspaceNavigation.jsx'
import Topbar from '../../components/design-system/Topbar.jsx'
import IconTile from '../../components/design-system/IconTile.jsx'
import ScoreRing from '../../components/design-system/ScoreRing.jsx'
import { GetAiLibrary } from '../../Features/AiReports/Services/report.api.js'
import { useTheme } from '../../contexts/themeContext.js'
import '../../styles/visual-system.scss'
import '../../styles/dashboard.scss'

const getReportTitle = (report) => {
  if (report.reportTitle?.trim()) return report.reportTitle.trim()
  if (report.targetRole?.trim()) return report.targetRole.trim()
  const description = String(report.jobDescription || '').replace(/\s+/g, ' ').trim()
  const jobTitle = description.match(/job\s*title:\s*([^*\n]+)/i)?.[1]?.trim()
  if (jobTitle) return jobTitle

  const firstLine = description.split(/[.!?]/, 1)[0].replace(/\*+/g, '').trim()
  return firstLine.length > 58 ? `${firstLine.slice(0, 55).trimEnd()}...` : firstLine || 'Interview report'
}

const getReportSummary = (report) => {
  if (report.targetRole?.trim()) return `Target role: ${report.targetRole.trim()}`
  const description = String(report.jobDescription || '')
    .replace(/\*\*/g, '')
    .replace(/job\s*title:\s*[^*\n]+/i, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!description) return 'Review the analysis and readiness details for this role.'
  return description.length > 112 ? `${description.slice(0, 109).trimEnd()}...` : description
}

const formatReportDate = (date) => {
  if (!date) return 'Date unavailable'
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime())
    ? 'Date unavailable'
    : parsedDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const getDateValue = (date) => {
  const timestamp = date ? new Date(date).getTime() : 0
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function Icon({ name, size = 20 }) {

  const paths = {
    briefcase: (
      <>
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m0 0L7 9m5-5 5 5" />
        <path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2" />
      </>
    ),
    alignment: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12h8m-4-4v8m-3.5-3.5 7-1" />
      </>
    ),
    skills: (
      <>
        <path d="M4 19V5m0 14h17" />
        <path d="m7 15 4-4 3 2 5-6" />
      </>
    ),
    roadmap: (
      <>
        <circle cx="6" cy="5" r="2" />
        <circle cx="18" cy="19" r="2" />
        <path d="M6 7v3a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v1" />
        <path d="M18 11v2" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14m-6-6 6 6-6 6" />
      </>
    ),
    file: (
      <>
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
        <path d="M13 3v7h7m-12 4h8m-8 4h8" />
      </>
    ),
    fileCheck: (
      <>
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
        <path d="M13 3v7h7m-7-7v7h7" />
        <path d="m15 17 2 2 4-4" />
      </>
    ),
    resumeAnalysis: (
      <>
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7" />
        <path d="M13 3v7h7m-7-7v7h7M8 14h3m-3 3h2" />
        <circle cx="17" cy="17" r="3" />
        <path d="m19.2 19.2 1.8 1.8" />
      </>
    ),
    code: (
      <>
        <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-12-4 14" />
      </>
    ),
    resumeBuilder: (
      <>
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
        <path d="M13 3v7h7m-12 3h8m-8 4h8" />
      </>
    ),
    checkCircle: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 2.5 2.5L16 9" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    sparkle: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L15 17l2.2-.8L19 14Z" /></>,
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}



/**
 * Career intake workspace page allowing candidates to submit job descriptions,
 * self-descriptions, and upload/preview PDF resumes for AI evaluation.
 *
 * @returns {import('react').JSX.Element}
 */
function Dashboard() {
  const { theme } = useTheme()
  const [jobDescription, setJobDescription] = useState('')
  const [selfDescription, setSelfDescription] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [selectedResumeFile, setSelectedResumeFile] = useState(null)
  const [resumePreviewUrl, setResumePreviewUrl] = useState('')
  const [isResumePreviewOpen, setIsResumePreviewOpen] = useState(false)
  const resumeInputRef = useRef(null)
  const consumedLandingIntakeRef = useRef(null)
  const {
    reports,
    HandleGenerateReport,
    HandleGetAllReports,
    HandleAiGeneratedResumePdf,
  } = UseAiReport()
  const { user, loading: authLoading, HandleLogout } = UseAuth()
  const { hash, pathname, state: landingIntake } = useLocation()
  const [authError, setAuthError] = useState('')
  const [reportsLoading, setReportsLoading] = useState(true)
  const [reportsError, setReportsError] = useState('')
  const [libraryResources, setLibraryResources] = useState({
    generatedResumes: [],
    projectAnalyses: [],
  })
  const [libraryLoading, setLibraryLoading] = useState(true)
  const [libraryError, setLibraryError] = useState('')
  const [activityFilter, setActivityFilter] = useState('All')
  const [selectedResumeReportId, setSelectedResumeReportId] = useState('')
  const [reportSearch, setReportSearch] = useState('')
  const [isResumeReportDialogOpen, setIsResumeReportDialogOpen] = useState(false)
  const [selectedProjectReportId, setSelectedProjectReportId] = useState('')
  const [projectDiscoveryRequest, setProjectDiscoveryRequest] = useState({ reportId: '', requestId: 0 })
  const [projectDiscoveryPending, setProjectDiscoveryPending] = useState(false)
  const [projectReportSearch, setProjectReportSearch] = useState('')
  const [isProjectReportDialogOpen, setIsProjectReportDialogOpen] = useState(false)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [landingProjectRequest, setLandingProjectRequest] = useState(null)

  const navigate = useNavigate()

  const handleLogout = async () => {
    setAuthError('')
    const result = await HandleLogout()
    if (result.success) {
      navigate('/', { replace: true })
    } else {
      setAuthError(result.message)
    }
  }

  useEffect(() => {
    return () => {
      if (resumePreviewUrl) {
        URL.revokeObjectURL(resumePreviewUrl)
      }
    }
  }, [resumePreviewUrl])

  useEffect(() => {
    let active = true

    const loadReports = async () => {
      const result = await HandleGetAllReports()
      if (!active) return

      if (result?.success) {
        const savedReports = Array.isArray(result.reports) ? result.reports : []
        setReportsError('')
        setSelectedResumeReportId((currentId) =>
          savedReports.some((report) => report._id === currentId)
            ? currentId
            : String(savedReports[0]?._id || ''),
        )
      } else {
        setReportsError(result?.message || 'Unable to load saved reports.')
      }

      setReportsLoading(false)
    }

    loadReports()
    return () => {
      active = false
    }
  }, [HandleGetAllReports])

  useEffect(() => {
    let active = true

    const loadLibraryResources = async () => {
      try {
        const library = await GetAiLibrary()
        if (active) {
          setLibraryResources({
            generatedResumes: Array.isArray(library?.generatedResumes)
              ? library.generatedResumes
              : [],
            projectAnalyses: Array.isArray(library?.projectAnalyses)
              ? library.projectAnalyses
              : [],
          })
          setLibraryError('')
        }
      } catch (error) {
        console.error('Failed to load dashboard activity:', error)
        if (active) setLibraryError('Saved resource activity is unavailable.')
      } finally {
        if (active) setLibraryLoading(false)
      }
    }

    loadLibraryResources()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!hash) return undefined

    const targetId = decodeURIComponent(hash.slice(1))
    const frameId = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    })

    return () => window.cancelAnimationFrame(frameId)
  }, [hash])

  useEffect(() => {
    if (landingIntake?.source !== 'landing-intake') return
    if (consumedLandingIntakeRef.current === landingIntake) return
    consumedLandingIntakeRef.current = landingIntake

    const frameId = window.requestAnimationFrame(() => {
      if (typeof landingIntake.jobDescription === 'string') {
        setJobDescription(landingIntake.jobDescription)
      }
      if (typeof landingIntake.selfDescription === 'string') {
        setSelfDescription(landingIntake.selfDescription)
      }

      if (landingIntake.resumeFile instanceof File) {
        const resumeFile = landingIntake.resumeFile
        if (resumeFile.type !== 'application/pdf' || resumeFile.size > 3 * 1024 * 1024) {
          setUploadError('The selected resume must be a PDF no larger than 3 MB.')
        } else {
          setSelectedResumeFile(resumeFile)
          setResumePreviewUrl(URL.createObjectURL(resumeFile))
          setUploadError('')
        }
      }

      if (typeof landingIntake.repository === 'string') {
        setLandingProjectRequest({
          repository: landingIntake.repository,
          deployedUrl: landingIntake.deployedUrl,
          reviewScope: landingIntake.reviewScope,
        })
      }

      navigate(`${pathname}${hash}`, { replace: true, state: null })
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [landingIntake, hash, navigate, pathname])

  const HandleReport = async () => {
    setUploadError('')
    const resumeFile = selectedResumeFile
    if (!resumeFile) {
      setUploadError('Please upload a PDF resume.')
      return
    }

    if (resumeFile.size > 3 * 1024 * 1024) {
      setUploadError('PDF must be 3 MB or smaller.')
      return
    }

    setGeneratingReport(true)
    try {
      const result = await HandleGenerateReport({
        resume: resumeFile,
        jobDescription,
        SelfDescription: selfDescription,
      })
      if (result?.success) {
        navigate(`/interview-report/report/${result.reportId}`)
      } else {
        setUploadError(result?.message || 'Unable to generate your report. Please try again.')
      }
    } finally {
      setGeneratingReport(false)
    }
  }

  const savedReports = Array.isArray(reports) ? reports : []
  const filteredResumeReports = savedReports.filter((report) => {
    const searchText = `${getReportTitle(report)} ${report.jobDescription || ''}`.toLowerCase()
    return searchText.includes(reportSearch.trim().toLowerCase())
  })
  const filteredProjectReports = savedReports.filter((report) => {
    const searchText = `${getReportTitle(report)} ${report.targetRole || ''} ${report.resumeTitle || ''} ${report._id || ''}`.toLowerCase()
    return searchText.includes(projectReportSearch.trim().toLowerCase())
  })
  const selectedResumeReport = savedReports.find(
    (report) => String(report._id) === selectedResumeReportId,
  )
  const selectedProjectReport = savedReports.find(
    (report) => String(report._id) === selectedProjectReportId,
  )
  const hasAnalyzedSelectedProjectReport =
    projectDiscoveryRequest.requestId > 0
    && projectDiscoveryRequest.reportId === selectedProjectReportId
  const latestReport = savedReports[0]
  const latestGeneratedResume = libraryResources.generatedResumes.reduce(
    (latest, resume) => !latest || getDateValue(resume.generatedAt || resume.updatedAt) > getDateValue(latest.generatedAt || latest.updatedAt)
      ? resume
      : latest,
    null,
  )
  const latestScore = latestReport?.readiness?.OverallScore
  const hasLatestScore = typeof latestScore === 'number' && Number.isFinite(latestScore)
  const analyzedProjectCount = libraryResources.projectAnalyses.reduce(
    (count, analysis) => count + (Array.isArray(analysis.projects) ? analysis.projects.length : 0),
    0,
  )
  const reportActivities = savedReports.map((report) => {
    const score = report.readiness?.OverallScore
    const hasScore = typeof score === 'number' && Number.isFinite(score)

    return {
      id: `report-${report._id}`,
      kind: 'analysis',
      category: 'Resume analysis',
      title: report.targetRole?.trim() || getReportTitle(report),
      date: report.createdAt,
      value: hasScore ? `${score} / 100` : 'Report ready',
      icon: 'fileCheck',
      to: `/interview-report/report/${report._id}`,
    }
  })
  const resumeActivities = libraryResources.generatedResumes.map((resume) => {
    const report = savedReports.find(
      (savedReport) => String(savedReport._id) === String(resume.report),
    )

    return {
      id: `resume-${resume._id || resume.report}`,
      kind: 'resume',
      category: 'Resume builder',
      title: report?.targetRole || (report ? getReportTitle(report) : resume.fileName || 'Tailored resume'),
      date: resume.generatedAt || resume.updatedAt || report?.createdAt,
      value: 'PDF ready',
      icon: 'file',
      to: '/ai-library',
    }
  })
  const recentActivities = [...reportActivities, ...resumeActivities]
    .sort((left, right) => getDateValue(right.date) - getDateValue(left.date))
    .slice(0, 4)
  const filteredRecentActivities = recentActivities.filter((activity) =>
    activityFilter === 'All' || activity.kind === (activityFilter === 'Analysis' ? 'analysis' : 'resume'),
  )
  const recommendedSteps = [
    {
      title: 'Review your career report',
      description: 'See role alignment and the areas to focus on next.',
      to: latestReport ? `/interview-report/report/${latestReport._id}` : '#new-assessment',
    },
    {
      title: 'Review your project analysis',
      description: 'Check code quality, security and performance.',
      to: analyzedProjectCount > 0 ? '/ai-library' : '#project-analyzer',
    },
    {
      title: 'Open your tailored resume',
      description: 'Build from your saved career report.',
      to: libraryResources.generatedResumes.length > 0 ? '/ai-library' : '#resume-studio',
    },
  ]

  return (
    <main className="workspace" data-theme={theme} data-dashboard-ui>
      <WorkspaceNavigation
        active="overview"
        menuContext="Overview"
        onLogout={handleLogout}
        logoutLoading={authLoading}
        logoutError={authError}
      />
      <Topbar
        context="Overview"
        onLogout={user ? handleLogout : undefined}
        logoutLoading={authLoading}
      />
      {authError && <p className="workspace-auth-error" role="alert">{authError}</p>}

      <div className="workspace-content">
        <section className="workspace-dashboard workspace-dashboard--reference" id="overview" aria-label="Career readiness">
          <div className="dashboard-overview__hero">
            <div className="dashboard-overview__hero-copy">
              <p className="dashboard-overview__eyebrow">AI career intelligence</p>
              <h1 id="workspace-dashboard-title">
                Welcome back
                {user?.Fullname?.firstname
                  ? <>
                    <br />
                    <span className="dashboard-overview__name">
                      {`${user.Fullname.firstname}${user.Fullname.lastname ? ` ${user.Fullname.lastname}` : ''}`}
                    </span>
                  </>
                  : ''}
              </h1>
              <p>
                {latestReport
                  ? <>Your latest report is for <strong>{latestReport.targetRole || getReportTitle(latestReport)}</strong>. Pick up where you left off or start a new analysis.</>
                  : 'Pick up where you left off or start a new analysis.'}
              </p>
              <div className="dashboard-overview__hero-actions">
                <a className="dashboard-overview__primary" href="#new-assessment">
                  New analysis <Icon name="arrow" size={16} />
                </a>
                {latestReport && (
                  <Link className="dashboard-overview__secondary" to={`/interview-report/report/${latestReport._id}`}>
                    View full report
                  </Link>
                )}
              </div>
            </div>
            <div className="dashboard-overview__hero-score">
              <ScoreRing value={hasLatestScore ? latestScore : null} label="Readiness" />
              {latestReport ? (
                <Link
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--analysis"
                  to={`/interview-report/report/${latestReport._id}`}
                >
                  <IconTile tone="coral" size="small">
                    <Icon name="fileCheck" size={16} />
                  </IconTile>
                  <span>
                    <strong>Resume analysis</strong>
                    <small>{reportsLoading ? 'Loading report...' : hasLatestScore ? `${latestScore} / 100` : 'Report ready'}</small>
                  </span>
                </Link>
              ) : (
                <a
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--analysis"
                  href="#new-assessment"
                >
                  <IconTile tone="coral" size="small">
                    <Icon name="file" size={16} />
                  </IconTile>
                  <span>
                    <strong>Resume analysis</strong>
                    <small>Compare your resume to a role</small>
                  </span>
                </a>
              )}
              {libraryResources.generatedResumes.length > 0 ? (
                <Link
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--resume"
                  to="/ai-library"
                >
                  <IconTile tone="green" size="small">
                    <Icon name="fileCheck" size={16} />
                  </IconTile>
                  <span>
                    <strong>PDF ready</strong>
                    <small>{formatReportDate(latestGeneratedResume.generatedAt || latestGeneratedResume.updatedAt || latestReport?.createdAt)}</small>
                  </span>
                </Link>
              ) : (
                <a
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--resume"
                  href="#resume-studio"
                >
                  <IconTile tone="green" size="small">
                    <Icon name="file" size={16} />
                  </IconTile>
                  <span>
                    <strong>Resume builder</strong>
                    <small>Build an ATS-friendly PDF</small>
                  </span>
                </a>
              )}
              {analyzedProjectCount > 0 ? (
                <Link
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--project"
                  to="/ai-library"
                >
                  <IconTile tone="indigo" size="small">
                    <Icon name="skills" size={16} />
                  </IconTile>
                  <span>
                    <strong>Project analysis</strong>
                    <small>Code and live app</small>
                  </span>
                </Link>
              ) : (
                <a
                  className="dashboard-overview__orbit-badge dashboard-overview__orbit-badge--project"
                  href="#project-analyzer"
                >
                  <IconTile tone="indigo" size="small">
                    <Icon name="skills" size={16} />
                  </IconTile>
                  <span>
                    <strong>Project analysis</strong>
                    <small>Code and live app</small>
                  </span>
                </a>
              )}
            </div>
          </div>

          <div className="dashboard-overview__features" aria-label="Features">
            <a className="workspace-dashboard__feature" href="#new-assessment">
              <IconTile tone="indigo" size="medium">
                <Icon name="resumeAnalysis" size={21} />
              </IconTile>
              <span>AI resume analysis</span>
              <strong>Match your resume to a job</strong>
              <p>Readiness score, skill gaps, roadmap and interview questions.</p>
              <b>Analyze my resume <Icon name="arrow" size={15} /></b>
            </a>
            <a className="workspace-dashboard__feature" href="#project-analyzer">
              <IconTile tone="coral" size="medium">
                <Icon name="code" size={21} />
              </IconTile>
              <span>AI project analysis</span>
              <strong>Audit a repo and live app</strong>
              <p>Code quality, security, performance and UI/UX review.</p>
              <b>Analyze a project <Icon name="arrow" size={15} /></b>
            </a>
            <a className="workspace-dashboard__feature" href="#resume-studio">
              <IconTile tone="green" size="medium">
                <Icon name="resumeBuilder" size={21} />
              </IconTile>
              <span>AI resume builder</span>
              <strong>Turn insights into a resume</strong>
              <p>ATS-friendly content, live preview and PDF export.</p>
              <b>Build my resume <Icon name="arrow" size={15} /></b>
            </a>
          </div>

          {libraryError && <p className="workspace-dashboard__notice" role="status">{libraryError}</p>}

          <div className="dashboard-overview__content">
            <section className="dashboard-overview__activity" aria-labelledby="recent-activity-title">
              <div className="dashboard-overview__section-heading">
                <h2 id="recent-activity-title">Recent activity</h2>
                <div className="dashboard-overview__activity-filters" role="group" aria-label="Filter activity">
                  {['All', 'Analysis', 'Resumes'].map((filter) => (
                    <button
                      className={activityFilter === filter ? 'is-active' : ''}
                      key={filter}
                      type="button"
                      aria-pressed={activityFilter === filter}
                      onClick={() => setActivityFilter(filter)}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
              {reportsLoading && libraryLoading ? (
                <p className="dashboard-overview__empty" role="status">Loading recent activity...</p>
              ) : filteredRecentActivities.length > 0 ? (
                <div className="dashboard-overview__activity-list">
                  {filteredRecentActivities.map((activity) => (
                    <Link className="dashboard-overview__activity-row" key={activity.id} to={activity.to}>
                      <span className={`dashboard-overview__activity-icon dashboard-overview__activity-icon--${activity.kind}`} aria-hidden="true">
                        <Icon name={activity.icon} size={19} />
                      </span>
                      <span className="dashboard-overview__activity-copy">
                        <strong>{activity.category}</strong>
                        <small>{activity.title} · {formatReportDate(activity.date)}</small>
                      </span>
                      <b className={`dashboard-overview__activity-status dashboard-overview__activity-status--${activity.kind}`}>
                        {activity.value}
                      </b>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="dashboard-overview__empty" role={reportsError ? 'alert' : 'status'}>
                  {reportsError || (activityFilter === 'Resumes'
                    ? 'Your generated resumes will appear here.'
                    : 'No activity yet. Start with a resume analysis to see your progress here.')}
                </p>
              )}
            </section>
            <article className="dashboard-overview__next-steps" aria-labelledby="dashboard-next-steps-title">
              <header className="dashboard-overview__section-heading">
                <h2 id="dashboard-next-steps-title">Next steps</h2>
              </header>
              <div className="dashboard-overview__step-list">
                {recommendedSteps.map((step, index) => (
                  <Link className="dashboard-overview__step" key={step.title} to={step.to}>
                    <span className="dashboard-overview__step-number">{index + 1}</span>
                    <strong>{step.title}</strong>
                    <small>{step.description}</small>
                  </Link>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="workspace-hero" id="new-assessment" aria-label="New assessment">
          <p className="workspace-eyebrow">
            New assessment
          </p>
          <h1 id="workspace-title">
            Measure yourself against the role.
          </h1>
          <p className="workspace-hero__description">
            Add your resume and job details to see where your experience aligns and what to work on next.
          </p>
        </section>

        <section className="analysis-panel" aria-label="New assessment">
          <div className="analysis-field">
            <div className="analysis-field__heading">
              <span>01</span>
              <label htmlFor="job-description">Job description</label>
            </div>
            <p className="dashboard-reference-sr-only" id="job-description-help">
              Paste the job description for the role you&apos;re targeting.
            </p>
            <textarea
              onChange={(e) => setJobDescription(e.target.value)}
              id="job-description"
              aria-describedby="job-description-help"
              placeholder="Paste the job responsibilities, required skills, qualifications, and experience..."
              rows={5}
            />
            <span className="analysis-field__count" aria-hidden="true">{jobDescription.length} characters</span>
          </div>

          <div className="analysis-field analysis-field--personal">
            <div className="analysis-field__heading">
              <span>02</span>
              <label htmlFor="self-description">Tell us about yourself</label>
            </div>
            <p className="dashboard-reference-sr-only" id="self-description-help">
              Describe your experience, technical strengths, projects, and career goals.
            </p>
            <textarea
              onChange={(e) => setSelfDescription(e.target.value)}
              id="self-description"
              aria-describedby="self-description-help"
              placeholder="Example: I'm a full-stack developer familiar with React, Node.js, Express, and MongoDB. I've built projects involving REST APIs, authentication, and real-time communication..."
              rows={5}
            />
            <span className="analysis-field__count" aria-hidden="true">{selfDescription.length} characters</span>
          </div>

          <div className="analysis-field analysis-field--resume">
            <div className={`analysis-field__heading resume-heading${selectedResumeFile ? ' resume-heading--selected' : ''}`}>
              <span>03</span>
              <div>
                <h2>Upload your resume</h2>
                <p>PDF format only</p>
              </div>
              {selectedResumeFile && (
                <Icon name="checkCircle" size={22} />
              )}
            </div>
            <div className={`resume-dropzone${selectedResumeFile ? ' resume-dropzone--selected' : ''}${uploadError ? ' resume-dropzone--error' : ''}`}>
              {!selectedResumeFile && (
                <span className="resume-dropzone__icon">
                  <Icon name="upload" size={21} />
                </span>
              )}
              <input
                ref={resumeInputRef}
                className="resume-input"
                type="file"
                accept="application/pdf,.pdf"
                aria-label="Choose a PDF resume"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    setSelectedResumeFile(file)
                    setResumePreviewUrl(URL.createObjectURL(file))
                    setIsResumePreviewOpen(false)
                    setUploadError('')
                  }
                }}
              />
              {selectedResumeFile ? (
                <div className="resume-selected">
                  <div className="resume-selected__main">
                    <span className="resume-dropzone__icon">
                      <Icon name="fileCheck" size={24} />
                    </span>
                    <div className="resume-dropzone__copy">
                      <h2 className="resume-file-name" title={selectedResumeFile.name}>
                        {selectedResumeFile.name}
                      </h2>
                      <p>PDF document · Ready to analyze</p>
                    </div>
                    <Icon name="checkCircle" size={22} />
                  </div>
                  <div className="resume-selected__actions">
                    <button
                      className="resume-preview-button"
                      type="button"
                      onClick={() => setIsResumePreviewOpen(true)}
                    >
                      <Icon name="eye" size={16} />
                      Preview
                    </button>
                    <div className="resume-selected__controls">
                      <button
                        className="resume-change-button"
                        type="button"
                        onClick={() => resumeInputRef.current?.click()}
                      >
                        Change file
                        <Icon name="upload" size={15} />
                      </button>
                      <button
                        className="resume-remove-button"
                        type="button"
                        onClick={() => {
                          setSelectedResumeFile(null)
                          setResumePreviewUrl('')
                          setIsResumePreviewOpen(false)
                          if (resumeInputRef.current) {
                            resumeInputRef.current.value = ''
                          }
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="resume-dropzone__copy">
                    <h2>Select a PDF resume</h2>
                    <p>Choose a file from your device to get started.</p>
                  </div>
                  <button
                    className="choose-file"
                    type="button"
                    onClick={() => resumeInputRef.current?.click()}
                  >
                    <Icon name="upload" size={16} />
                    Choose PDF
                  </button>
                </>
              )}
            </div>
            {uploadError && <p className="resume-error" role="alert">{uploadError}</p>}
          </div>

          {selectedResumeFile ? (
            <div className="analysis-actions analysis-actions--resume-selected">
              <button onClick={HandleReport} className="analyze-button" type="button" disabled={generatingReport}>
                {generatingReport ? 'Analyzing...' : 'Analyze my profile'}
                <Icon name="arrow" size={18} />
              </button>
              <p>Your resume is selected and ready for analysis.</p>
            </div>
          ) : (
            <div className="analysis-actions">
              <button onClick={HandleReport} className="analyze-button" type="button" disabled={generatingReport}>
                {generatingReport ? 'Analyzing...' : 'Analyze my profile'}
                <Icon name="arrow" size={18} />
              </button>
              <p>Your analysis will help you understand role alignment and areas to improve.</p>
            </div>
          )}
        </section>

        <section className="workspace-resume-studio" id="resume-studio" aria-labelledby="resume-studio-title">
          <div className="workspace-resume-studio__heading">
            <span className="workspace-resume-studio__icon" aria-hidden="true">
              <Icon name="file" size={23} />
            </span>
            <div>
              <p className="workspace-resume-studio__eyebrow">PERSONALIZED DOCUMENT</p>
              <h2 id="resume-studio-title">Create an AI resume</h2>
              <p>Choose an interview report and generate a tailored, ATS-friendly resume PDF.</p>
            </div>
            <div className="workspace-resume-studio__art" aria-hidden="true">
              <Icon name="fileCheck" size={42} />
              <span>AI</span>
              <i />
              <i />
            </div>
          </div>

          {reportsLoading ? (
            <p className="workspace-resume-studio__status" role="status">Loading your saved reports...</p>
          ) : reportsError ? (
            <p className="workspace-resume-studio__error" role="alert">{reportsError}</p>
          ) : savedReports.length > 0 ? (
            <div className="workspace-resume-studio__workspace">
              <section className="workspace-resume-selection" aria-label="Resume source report">
                <span className="workspace-resume-selection__icon" aria-hidden="true">
                  <Icon name="briefcase" size={19} />
                </span>
                <div className="workspace-resume-selection__copy">
                  <span className="workspace-resume-selection__eyebrow">USING INTERVIEW REPORT</span>
                  <strong>{selectedResumeReport ? getReportTitle(selectedResumeReport) : 'Choose a report to get started'}</strong>
                  {selectedResumeReport && (
                    <span>{getReportSummary(selectedResumeReport)} · {formatReportDate(selectedResumeReport.createdAt)}</span>
                  )}
                </div>
                <button
                  className="workspace-resume-selection__button"
                  type="button"
                  onClick={() => setIsResumeReportDialogOpen(true)}
                >
                  {selectedResumeReport ? 'Change report' : 'Choose report'}
                  <Icon name="arrow" size={16} />
                </button>
              </section>

              <div className="workspace-resume-generator">
                {selectedResumeReport ? (
                  <AiGeneratedResumeSection
                    key={selectedResumeReportId}
                    theme={theme}
                    variant="workspace"
                    reportId={selectedResumeReportId}
                    onGenerate={HandleAiGeneratedResumePdf}
                  />
                ) : (
                  <div className="workspace-resume-generator__empty">
                    <Icon name="file" size={38} />
                    <h3>Select a report to get started</h3>
                    <p>Choose an interview report to prepare a tailored resume.</p>
                    <button type="button" onClick={() => setIsResumeReportDialogOpen(true)}>Choose a report</button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="workspace-resume-studio__empty">
              <p>You need an interview report before you can create a tailored resume.</p>
              <a href="#job-description">Create an interview report above</a>
            </div>
          )}
        </section>

        <section className="workspace-project-studio" id="project-analyzer" aria-labelledby="project-studio-title">
          <div className="workspace-project-studio__heading">
            <span className="workspace-project-studio__icon" aria-hidden="true">
              <Icon name="skills" size={23} />
            </span>
            <div>
              <p className="workspace-resume-studio__eyebrow">PORTFOLIO REVIEW</p>
              <h2 id="project-studio-title">Analyze resume projects</h2>
              <p>Select a saved resume report to review its GitHub repositories and deployed projects.</p>
            </div>
            {savedReports.length > 3 && (
              <button
                className="workspace-project-studio__select"
                type="button"
                onClick={() => setIsProjectReportDialogOpen(true)}
              >
                All reports <Icon name="arrow" size={16} />
              </button>
            )}
          </div>
          {landingProjectRequest && (
            <p className="workspace-resume-studio__status" role="status">
              Landing page repository selected: <a href={landingProjectRequest.repository} target="_blank" rel="noreferrer">{landingProjectRequest.repository}</a>.
              {' '}              Choose a saved resume report below to review projects associated with it.
              {landingProjectRequest.deployedUrl && <> Deployed site: <a href={landingProjectRequest.deployedUrl} target="_blank" rel="noreferrer">{landingProjectRequest.deployedUrl}</a>.</>}
              {landingProjectRequest.reviewScope?.length > 0 && <> Requested areas: {landingProjectRequest.reviewScope.join(', ')}.</>}
            </p>
          )}

          {!reportsLoading && !reportsError && savedReports.length > 0 && (
            <div className="workspace-project-studio__report-options">
              <div role="group" aria-label="Choose a resume report">
                {savedReports.slice(0, 3).map((report) => {
                  const reportId = String(report._id || '')
                  const isSelected = reportId === selectedProjectReportId

                  return (
                    <button
                      className={isSelected ? 'is-selected' : ''}
                      key={reportId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (reportId === selectedProjectReportId) return
                        setSelectedProjectReportId(reportId)
                        setProjectDiscoveryRequest((request) => ({ ...request, reportId: '' }))
                      }}
                    >
                      {report.targetRole || getReportTitle(report)}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {reportsLoading ? (
            <p className="workspace-resume-studio__status" role="status">Loading saved resumes...</p>
          ) : reportsError ? (
            <p className="workspace-resume-studio__error" role="alert">{reportsError}</p>
          ) : selectedProjectReport ? (
            <div className="workspace-project-studio__content" id="project-analysis-content">
              {projectDiscoveryRequest.requestId > 0 && projectDiscoveryRequest.reportId === selectedProjectReportId ? (
                <ProjectAnalysisSection
                  key={selectedProjectReportId}
                  reportId={selectedProjectReportId}
                  discoveryRequest={projectDiscoveryRequest}
                  onDiscoveryComplete={setProjectDiscoveryPending}
                />
              ) : (
                <p className="workspace-project-studio__empty" role="status">
                  <strong>{getReportTitle(selectedProjectReport)}</strong>
                  <span> selected. Ready for project analysis.</span>
                </p>
              )}
            </div>
          ) : savedReports.length > 0 ? (
            <p className="workspace-project-studio__empty" role="status">Choose a saved resume to begin.</p>
          ) : (
            <div className="workspace-project-studio__empty">
              <h3>No saved resumes yet</h3>
              <p>Create an interview report with a PDF resume first. It will be available here for project analysis.</p>
              <a href="#job-description">Create an interview report</a>
            </div>
          )}
          {!reportsLoading && !reportsError && savedReports.length > 0 && (
            <div className="workspace-project-studio__actions">
              <button
                className="workspace-project-studio__analyze"
                type="button"
                disabled={projectDiscoveryPending || hasAnalyzedSelectedProjectReport}
                aria-busy={projectDiscoveryPending}
                onClick={() => {
                  const reportId = selectedProjectReportId || String(savedReports[0]?._id || '')
                  if (!reportId) return
                  setSelectedProjectReportId(reportId)
                  setProjectDiscoveryPending(true)
                  setProjectDiscoveryRequest((request) => ({
                    reportId,
                    requestId: request.requestId + 1,
                  }))
                }}
              >
                {projectDiscoveryPending ? 'Analyzing projects...' : 'Analyze selected resume'}
                {!projectDiscoveryPending && <Icon name="arrow" size={15} />}
              </button>
            </div>
          )}
        </section>

        <section className="benefits" aria-label="What you get">
          <article className="benefit benefit--alignment">
            <span className="benefit__icon"><Icon name="alignment" /></span>
            <div>
              <span className="benefit__step">Step 01</span>
              <h2>Role alignment</h2>
              <p>Understand how your experience relates to the role.</p>
            </div>
          </article>
          <article className="benefit benefit--skills">
            <span className="benefit__icon"><Icon name="skills" /></span>
            <div>
              <span className="benefit__step">Step 02</span>
              <h2>Skill gap analysis</h2>
              <p>Identify skills that need further development.</p>
            </div>
          </article>
          <article className="benefit benefit--roadmap">
            <span className="benefit__icon"><Icon name="roadmap" /></span>
            <div>
              <span className="benefit__step">Step 03</span>
              <h2>Preparation roadmap</h2>
              <p>Organize what to learn and practice next.</p>
            </div>
          </article>
        </section>

        <footer className="workspace-dashboard-footer">
          <span>Joblystics · AI career intelligence</span>
          <a href="#overview">Back to top <span aria-hidden="true">↑</span></a>
        </footer>
      </div>
      {isResumeReportDialogOpen && (
        <div
          className="workspace-project-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsResumeReportDialogOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setIsResumeReportDialogOpen(false)
          }}
        >
          <section
            className="workspace-project-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-report-dialog-title"
          >
            <header className="workspace-project-dialog__header">
              <div>
                <p className="workspace-resume-studio__eyebrow">SAVED REPORTS</p>
                <h2 id="resume-report-dialog-title">Choose a report</h2>
                <p>Select the interview report to tailor your resume.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsResumeReportDialogOpen(false)}
                autoFocus
                aria-label="Close dialog"
              >
                ×
              </button>
            </header>
            <label className="workspace-resume-search" htmlFor="resume-report-search">
              <Icon name="search" size={17} />
              <input
                id="resume-report-search"
                type="search"
                value={reportSearch}
                onChange={(event) => setReportSearch(event.target.value)}
                placeholder="Search by job title or role..."
              />
            </label>
            {filteredResumeReports.length > 0 ? (
              <div className="workspace-project-dialog__list" role="listbox" aria-label="Saved interview reports">
                {filteredResumeReports.map((report) => {
                  const reportId = String(report._id || '')
                  const score = report.readiness?.OverallScore
                  const validScore = typeof score === 'number' && Number.isFinite(score)

                  return (
                    <button
                      className="workspace-project-dialog__option workspace-resume-dialog__option"
                      key={reportId}
                      type="button"
                      role="option"
                      aria-selected={reportId === selectedResumeReportId}
                      onClick={() => {
                        setSelectedResumeReportId(reportId)
                        setReportSearch('')
                        setIsResumeReportDialogOpen(false)
                      }}
                    >
                      <span className="workspace-project-dialog__option-title">{getReportTitle(report)}</span>
                      <span className="workspace-project-dialog__option-date">{getReportSummary(report)}</span>
                      <span className="workspace-project-dialog__option-date">
                        {report.resumeTitle ? `Resume: ${report.resumeTitle} · ` : ''}{formatReportDate(report.createdAt)}
                      </span>
                      <span className="workspace-project-dialog__option-id">
                        ID: {reportId.slice(-8)} · Readiness: {validScore ? score : '—'}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="workspace-project-dialog__empty">No saved report matches that search.</p>
            )}
          </section>
        </div>
      )}
      {isProjectReportDialogOpen && (
        <div
          className="workspace-project-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsProjectReportDialogOpen(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setIsProjectReportDialogOpen(false)
          }}
        >
          <section
            className="workspace-project-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-report-dialog-title"
          >
            <header className="workspace-project-dialog__header">
              <div>
                <p className="workspace-resume-studio__eyebrow">SAVED RESUMES</p>
                <h2 id="project-report-dialog-title">Choose a resume to analyze</h2>
                <p>Select by report title and ID.</p>
              </div>
              <button type="button" onClick={() => setIsProjectReportDialogOpen(false)} autoFocus aria-label="Close dialog">×</button>
            </header>
            <label className="workspace-resume-search" htmlFor="project-report-search">
              <Icon name="search" size={17} />
              <input
                id="project-report-search"
                type="search"
                value={projectReportSearch}
                onChange={(event) => setProjectReportSearch(event.target.value)}
                placeholder="Search by title or report ID..."
              />
            </label>
            {filteredProjectReports.length > 0 ? (
              <div className="workspace-project-dialog__list" role="listbox" aria-label="Saved resume reports">
                {filteredProjectReports.map((report) => {
                  const reportId = String(report._id || '')
                  return (
                    <button
                      className="workspace-project-dialog__option"
                      key={reportId}
                      type="button"
                      role="option"
                      aria-selected={reportId === selectedProjectReportId}
                      onClick={() => {
                        if (reportId === selectedProjectReportId) {
                          setProjectReportSearch('')
                          setIsProjectReportDialogOpen(false)
                          return
                        }
                        setSelectedProjectReportId(reportId)
                        setProjectDiscoveryRequest((request) => ({ ...request, reportId: '' }))
                        setProjectReportSearch('')
                        setIsProjectReportDialogOpen(false)
                      }}
                    >
                      <span className="workspace-project-dialog__option-title">{getReportTitle(report)}</span>
                      {report.targetRole && <span className="workspace-project-dialog__option-date">Target role: {report.targetRole}</span>}
                      {report.resumeTitle && <span className="workspace-project-dialog__option-date">Resume: {report.resumeTitle}</span>}
                      <span className="workspace-project-dialog__option-id">ID: {reportId}</span>
                      <span className="workspace-project-dialog__option-date">{formatReportDate(report.createdAt)}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="workspace-project-dialog__empty">No saved report matches that title or ID.</p>
            )}
          </section>
        </div>
      )}
      {isResumePreviewOpen && resumePreviewUrl && (
        <div
          className="resume-preview-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsResumePreviewOpen(false)
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setIsResumePreviewOpen(false)
            }
          }}
        >
          <section
            className="resume-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-preview-title"
          >
            <header className="resume-preview-header">
              <div>
                <h2 id="resume-preview-title">Resume preview</h2>
                <p>{selectedResumeFile?.name}</p>
              </div>
              <button
                className="resume-preview-close"
                type="button"
                onClick={() => setIsResumePreviewOpen(false)}
                autoFocus
              >
                Close
              </button>
            </header>
            <iframe
              className="resume-preview-frame"
              src={resumePreviewUrl}
              title={`Preview of ${selectedResumeFile?.name || 'selected resume'}`}
            />
          </section>
        </div>
      )}
    </main>
  )
}

export default Dashboard
