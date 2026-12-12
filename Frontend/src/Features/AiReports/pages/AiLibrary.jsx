import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import WorkspaceNavigation from '../../../components/WorkspaceNavigation.jsx'
import Topbar from '../../../components/design-system/Topbar.jsx'
import StatCard from '../../../components/design-system/StatCard.jsx'
import IconTile from '../../../components/design-system/IconTile.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import { GetAiLibrary, GetGeneratedResumePdf } from '../Services/report.api.js'
import '../styles/interview.report.scss'
import '../styles/ai-library.scss'
import '../../../styles/visual-system.scss'
import '../styles/ai-library-redesign.scss'
import DataPagination from '../../../components/DataPagination.jsx'

const getReportTitle = (report) =>
  report.reportTitle?.trim() || report.targetRole?.trim() || report.resumeTitle || 'Interview report'

const formatDate = (date) => {
  if (!date) return 'Date unavailable'
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime())
    ? 'Date unavailable'
    : parsedDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const getRepositories = (project) => project.Github?.repositories || []
const getMainRepository = (project) => getRepositories(project)[0]
const getProjectDescription = (project) =>
  getMainRepository(project)?.describe || getMainRepository(project)?.purpose || ''
const getLighthouseScore = (project, device) =>
  project.Deployed?.lighthouseAudit?.[device]?.categoryScores?.performance

function ProjectScore({ label, value }) {
  if (typeof value !== 'number') return null

  return (
    <div className="ai-library-project-card__score">
      <span>{label}</span>
      <strong>{value}<small>/100</small></strong>
    </div>
  )
}

export default function AiLibrary() {
  const { theme } = useTheme()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(search)
  const [filter, setFilter] = useState(searchParams.get('type') || 'all')
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page')) || 1))
  const [pageSize, setPageSize] = useState(Number(searchParams.get('size')) || 10)
  const [library, setLibrary] = useState({
    reports: [],
    generatedResumes: [],
    projectAnalyses: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingReportId, setDownloadingReportId] = useState('')
  const [previewingReportId, setPreviewingReportId] = useState('')
  const [previewResume, setPreviewResume] = useState(null)

  useEffect(() => {
    if (!previewResume?.url) return undefined

    return () => URL.revokeObjectURL(previewResume.url)
  }, [previewResume])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search, debouncedSearch])

  useEffect(() => {
    const next = new URLSearchParams()
    if (search) next.set('q', search)
    if (filter !== 'all') next.set('type', filter)
    if (page > 1) next.set('page', String(page))
    if (pageSize !== 10) next.set('size', String(pageSize))
    setSearchParams(next, { replace: true })
  }, [search, filter, page, pageSize, setSearchParams])

  useEffect(() => {
    let active = true

    const loadLibrary = async () => {
      try {
        const reports = await GetAiLibrary()
        if (active) {
          setLibrary({
            reports: Array.isArray(reports?.reports) ? reports.reports : [],
            generatedResumes: Array.isArray(reports?.generatedResumes) ? reports.generatedResumes : [],
            projectAnalyses: Array.isArray(reports?.projectAnalyses) ? reports.projectAnalyses : [],
          })
          setError('')
        }
      } catch (loadError) {
        console.error('Failed to load AI library:', loadError)
        if (active) setError('Unable to load your generated content. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadLibrary()
    return () => {
      active = false
    }
  }, [])

  const reportsById = new Map(library.reports.map((report) => [String(report._id), report]))
  const resumes = library.generatedResumes
    .map((resume) => ({ ...resume, sourceReport: reportsById.get(String(resume.report)) }))
    .filter((resume) => resume.sourceReport)
  const projectAnalyses = library.projectAnalyses
    .map((analysis) => ({ ...analysis, sourceReport: reportsById.get(String(analysis.report)) }))
    .filter((analysis) => analysis.sourceReport)
  const projects = projectAnalyses.flatMap((analysis) =>
    analysis.projects.map((project) => ({
      ...project,
      sourceReport: analysis.sourceReport,
      analysisDate: analysis.updatedAt,
    })),
  )
  const mobileScore = projects
    .map((project) => getLighthouseScore(project, 'mobile'))
    .find((score) => typeof score === 'number' && Number.isFinite(score))

  const filteredResumes = (() => {
    if (filter === 'projects') return []
    const query = debouncedSearch.trim().toLowerCase()
    if (!query) return resumes
    return resumes.filter((resume) => [
      getReportTitle(resume.sourceReport),
      resume.sourceReport?.targetRole,
      resume.sourceReport?.resumeTitle,
      resume.fileName,
    ].some((value) => String(value || '').toLowerCase().includes(query)))
  })()

  const filteredProjects = (() => {
    if (filter === 'resumes') return []
    const query = debouncedSearch.trim().toLowerCase()
    if (!query) return projects
    return projects.filter((project) => [
      project.ProjectName,
      getProjectDescription(project),
      project.sourceReport?.targetRole,
      getRepositories(project)[0]?.describe,
    ].some((value) => String(value || '').toLowerCase().includes(query)))
  })()

  const combinedItems = filteredResumes.length + filteredProjects.length
  const totalPages = Math.max(1, Math.ceil(combinedItems / pageSize))
  const effectivePage = Math.min(page, totalPages)
  const searching = search !== debouncedSearch
  const combinedRecords = [
    ...filteredResumes.map((item) => ({ kind: 'resume', item })),
    ...filteredProjects.map((item) => ({ kind: 'project', item })),
  ]
  const visibleRecords = combinedRecords.slice((effectivePage - 1) * pageSize, effectivePage * pageSize)
  const visibleResumes = visibleRecords.filter((record) => record.kind === 'resume').map((record) => record.item)
  const visibleProjects = visibleRecords.filter((record) => record.kind === 'project').map((record) => record.item)

  const handleDownload = async (resume) => {
    const reportId = String(resume.report)
    setDownloadingReportId(reportId)
    try {
      const pdf = await GetGeneratedResumePdf(reportId)
      const downloadUrl = URL.createObjectURL(pdf)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = resume.fileName || `Generated-Resume-${reportId}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    } catch (downloadError) {
      console.error('Failed to download generated resume:', downloadError)
      setError('Unable to download this resume. Please try again.')
    } finally {
      setDownloadingReportId('')
    }
  }

  const handlePreview = async (resume) => {
    const reportId = String(resume.report)
    setPreviewingReportId(reportId)
    setError('')
    try {
      const pdf = await GetGeneratedResumePdf(reportId)
      setPreviewResume({
        url: URL.createObjectURL(pdf),
        reportId,
        title: getReportTitle(resume.sourceReport),
        fileName: resume.fileName || `Generated-Resume-${reportId}.pdf`,
      })
    } catch (previewError) {
      console.error('Failed to preview generated resume:', previewError)
      setError('Unable to preview this resume. Please try again.')
    } finally {
      setPreviewingReportId('')
    }
  }

  return (
    <main className="ir-page ai-library-page" data-theme={theme}>
      <WorkspaceNavigation active="library" referenceMode />
      <Topbar
        context="AI library"
        actions={
          <Link className="jl-topbar__new" to="/dashboard#new-assessment">
            Create more <span aria-hidden="true">→</span>
          </Link>
        }
      />

      <div className="ir-container">
        <section className="ir-report-header ir-report-header--compact ai-library-header">
          <div>
            <p className="ir-report-kicker">YOUR WORKSPACE</p>
            <h1>AI library</h1>
            <p className="ir-report-subtitle">Your generated resumes and saved project reviews, all in one place.</p>
          </div>
          <div className="ai-library-header__content">
            <div className="ai-library-header__stats" aria-label="AI library summary">
              <StatCard
                value={library.generatedResumes.length}
                label="Resumes"
                detail="Ready to download"
                tone="green"
              />
              <StatCard
                value={library.projectAnalyses.length}
                label="Projects"
                detail="Saved project audits"
                tone="coral"
              />
              <StatCard
                value={typeof mobileScore === 'number' ? Math.round(mobileScore) : '—'}
                label="Mobile score"
                detail="Lighthouse"
                tone="indigo"
              />
            </div>
          </div>
        </section>

        {error && (
          <div className="ai-library-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => window.location.reload()}>Try again</button>
          </div>
        )}
        {loading && <p className="ir-empty-state" role="status">Loading your AI library...</p>}

        {!loading && !error && resumes.length === 0 && projects.length === 0 && (
          <section className="ai-library-empty">
            <h2>Your AI library is empty</h2>
            <p>Generated resumes and completed project analyses will be saved here.</p>
            <Link className="ir-text-link" to="/dashboard">Go to your workspace</Link>
          </section>
        )}

        {!loading && (resumes.length > 0 || projects.length > 0) && (
          <>
          <div className="data-toolbar" role="search">
            <label className="data-toolbar__search" aria-label="Search AI library">
              <div>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(1) }}
                  placeholder="Search resume, project, role or repository"
                />
                {search && (
                  <button type="button" onClick={() => { setSearch(''); setPage(1) }} aria-label="Clear AI library search">Clear</button>
                )}
              </div>
            </label>
            <div className="data-toolbar__filters" role="group" aria-label="Filter AI library">
              <div>
                {[
                  ['all', 'All'],
                  ['resumes', 'Resumes'],
                  ['projects', 'Projects'],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={filter === value ? 'is-active' : ''}
                    aria-pressed={filter === value}
                    onClick={() => { setFilter(value); setPage(1) }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {searching && <p className="data-toolbar__status" role="status">Searching AI library...</p>}
          {combinedItems === 0 ? (
            <section className="ai-library-empty">
              <h2>No matching content</h2>
              <p>Try another search or clear the active filter.</p>
              <button type="button" onClick={() => { setSearch(''); setFilter('all'); setPage(1) }}>Clear filters</button>
            </section>
          ) : (
          <div className="ai-library-sections">
            <section className="ai-library-section" aria-labelledby="ai-library-resumes-title">
              <header className="ai-library-section__heading">
                <div>
                  <p className="ir-report-kicker">PERSONALIZED DOCUMENTS</p>
                  <h2 id="ai-library-resumes-title">Generated resumes</h2>
                  <p>Download resumes generated from your saved interview reports.</p>
                </div>
                <span>{resumes.length}</span>
              </header>

              {visibleResumes.length ? (
                <div className="ai-library-resume-list">
                  {visibleResumes.map((resume, index) => (
                    <article className={`ai-library-resume ai-library-resume--${index % 3}`} key={resume._id}>
                      <div className="ai-library-resume__preview-area" aria-hidden="true">
                        <div className="ai-library-resume__document">
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                        </div>
                      </div>
                      <div>
                        <h3>{getReportTitle(resume.sourceReport)}</h3>
                        <p>{resume.sourceReport.targetRole ? `Target role: ${resume.sourceReport.targetRole}` : 'Tailored AI resume'}</p>
                        {resume.sourceReport.resumeTitle && <p>Source resume: {resume.sourceReport.resumeTitle}</p>}
                        <small>Generated {formatDate(resume.generatedAt || resume.updatedAt || resume.sourceReport.createdAt)}</small>
                      </div>
                      <div className="ai-library-resume__actions">
                        <button
                          className="ai-library-resume__preview"
                          type="button"
                          onClick={() => handlePreview(resume)}
                          disabled={previewingReportId !== ''}
                          aria-busy={previewingReportId === String(resume.report)}
                        >
                          {previewingReportId === String(resume.report) ? 'Preparing...' : 'Preview'}
                        </button>
                        <button
                          className="ai-library-resume__download"
                          type="button"
                          onClick={() => handleDownload(resume)}
                          disabled={downloadingReportId === String(resume.report)}
                          aria-busy={downloadingReportId === String(resume.report)}
                        >
                          {downloadingReportId === String(resume.report) ? 'Preparing...' : 'Download'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="ai-library-section__empty">No AI resumes generated yet.</p>
              )}
            </section>

            <section className="ai-library-section" aria-labelledby="ai-library-projects-title">
              <header className="ai-library-section__heading">
                <div>
                  <p className="ir-report-kicker">PORTFOLIO REVIEW</p>
                  <h2 id="ai-library-projects-title">Analyzed projects</h2>
                  <p>Review saved GitHub and deployment analysis results.</p>
                </div>
                <span>{projects.length}</span>
              </header>

              {visibleProjects.length ? (
                <div className="ai-library-project-list">
                  {visibleProjects.map((project) => {
                    const projectId = String(project._id || '')
                    const hasGithub = Boolean(project.Github)
                    const hasDeployment = Boolean(project.Deployed)

                    return (
                      <Link
                        className="ai-library-project-card"
                        key={projectId}
                        to={`/ai-library/projects/${projectId}`}
                        aria-label={`View full analysis for ${project.ProjectName}`}
                      >
                        <IconTile tone="coral" size="large">
                          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-12-4 14" />
                          </svg>
                        </IconTile>
                        <div className="ai-library-project-card__main">
                          <div>
                            <h3>{project.ProjectName}</h3>
                            <p className="ai-library-project-card__description">
                              {project.sourceReport.targetRole || getProjectDescription(project)}
                              {' · Analyzed '}
                              {formatDate(project.analysisDate || project.sourceReport.updatedAt || project.sourceReport.createdAt)}
                            </p>
                          </div>
                          <div className="ai-library-project-card__sources" aria-label="Available analysis sources">
                            <span className={hasGithub ? 'is-available' : 'is-unavailable'}>
                              GitHub: {hasGithub ? 'available' : 'not available'}
                            </span>
                            <span className={hasDeployment ? 'is-available' : 'is-unavailable'}>
                              Deployment: {hasDeployment ? 'available' : 'not available'}
                            </span>
                          </div>
                        </div>

                        <div className="ai-library-project-card__scores">
                          <ProjectScore label="Mobile" value={getLighthouseScore(project, 'mobile')} />
                          <ProjectScore label="Desktop" value={getLighthouseScore(project, 'desktop')} />
                        </div>

                        <span className="ai-library-project-card__view">View analysis <span aria-hidden="true">→</span></span>
                      </Link>
                    )
                  })}
                </div>
              ) : (
                <p className="ai-library-section__empty">No project analyses completed yet.</p>
              )}
            </section>
          </div>
          )}
          {combinedItems > 0 && (
            <DataPagination
              page={effectivePage}
              pageSize={pageSize}
              totalItems={combinedItems}
              label="library items"
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(1) }}
            />
          )}
          </>
        )}
      </div>
      {previewResume && createPortal(
        <div
          className="ai-library-preview-backdrop"
          data-theme={theme}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewResume(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPreviewResume(null)
          }}
        >
          <section
            className="ai-library-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-library-preview-title"
          >
            <header>
              <div>
                <span>RESUME PREVIEW</span>
                <h2 id="ai-library-preview-title">{previewResume.title}</h2>
                <p>Review your saved PDF before downloading.</p>
              </div>
              <div className="ai-library-preview-dialog__actions">
                <a href={previewResume.url} target="_blank" rel="noreferrer">Open in new tab</a>
                <a href={previewResume.url} download={previewResume.fileName}>Download PDF</a>
                <button
                  type="button"
                  onClick={() => setPreviewResume(null)}
                  autoFocus
                  aria-label="Close resume preview"
                >
                  ×
                </button>
              </div>
            </header>
            <div className="ai-library-preview-dialog__document">
              <iframe
                src={previewResume.url}
                title={`Preview of ${previewResume.title}`}
              />
            </div>
          </section>
        </div>,
        document.body,
      )}
    </main>
  )
}
