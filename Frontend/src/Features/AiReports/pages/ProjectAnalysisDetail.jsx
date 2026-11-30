import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import WorkspaceNavigation from '../../../components/WorkspaceNavigation.jsx'
import ToggleTheme from '../../../components/ToggleTheme/ToggleTheme.jsx'
import { useTheme } from '../../../contexts/themeContext.js'
import { GetProjectAnalysisById } from '../Services/report.api.js'
import '../styles/interview.report.scss'
import '../styles/ai-library.scss'
import '../../../styles/visual-system.scss'

const isValidObjectId = (value) => /^[a-f\d]{24}$/i.test(value || '')

const hasContent = (value) => {
  if (typeof value === 'string') return Boolean(value.trim())
  if (typeof value === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.some(hasContent)
  if (value && typeof value === 'object') return Object.values(value).some(hasContent)
  return false
}

const formatDate = (date) => {
  if (!date) return 'Date unavailable'
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime())
    ? 'Date unavailable'
    : parsedDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const sectionIcons = {
  default: <path d="M12 3.5 14.6 9l5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 3.5Z" />,
  'Project overview': <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h4" /></>,
  'Repository information': <><circle cx="12" cy="12" r="9" /><path d="M9 19.5c0-1.5-.1-2.3-.8-3.1-2.7-.3-3.7-1.7-3.7-4.2 0-1.1.4-2.1 1.1-2.8-.2-.7-.2-1.7.1-2.4 1.4 0 2.1.7 2.5 1.1a9 9 0 0 1 7.6 0c.4-.4 1.1-1.1 2.5-1.1.3.7.3 1.7.1 2.4.7.7 1.1 1.7 1.1 2.8 0 2.5-1 3.9-3.7 4.2-.7.8-.8 1.6-.8 3.1" /></>,
  'Architecture analysis': <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="9" y="14" width="6" height="6" rx="1" /><path d="M7 10v2h10v-2m-5 2v2" /></>,
  'Code quality': <><path d="m8 12 2.5 2.5L16.5 8" /><circle cx="12" cy="12" r="9" /></>,
  'Performance analysis': <><path d="M3.5 17.5 9 12l3.5 3.5L20.5 7.5" /><path d="M15.5 7.5h5v5" /></>,
  'Website overview': <><circle cx="12" cy="12" r="9" /><path d="M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  'UI/UX review': <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9h17M8 4.5v4.5m4-4.5v4.5m-4 4h3m-3 3h7" /></>,
  Accessibility: <><circle cx="12" cy="5" r="1.5" /><path d="M5 8.5c2.2 1.3 11.8 1.3 14 0M12 8.5v5m0 0-3.5 6m3.5-6 3.5 6" /></>,
  'Features observed': <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>,
  'Suggested improvements': <><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1" /><circle cx="12" cy="12" r="4" /></>,
  'Evidence and limitations': <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  website: <><circle cx="12" cy="12" r="9" /><path d="M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  mobile: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M10 5h4m-3 13h2" /></>,
  desktop: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
  feature: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /></>,
}

function SectionIcon({ title }) {
  return (
    <span className="ai-project-detail__section-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {sectionIcons[title] || sectionIcons.default}
      </svg>
    </span>
  )
}

function ListValue({ items }) {
  if (!Array.isArray(items) || !items.length) return null
  return (
    <ul className="ai-project-detail__list">
      {items.map((item, index) => {
        const text = typeof item === 'string'
          ? item
          : [item?.source || item?.strategy, item?.message].filter(Boolean).join(': ')
        return text ? <li key={`${text}-${index}`}>{text}</li> : null
      })}
    </ul>
  )
}

function DetailSection({ title, fields = [], children, className = '' }) {
  const visibleFields = fields.filter((field) => hasContent(field.value))
  if (!visibleFields.length && !children) return null

  return (
    <section className={`ai-project-detail__section ${className}`}>
      <div className="ai-project-detail__section-heading">
        <SectionIcon title={title} />
        <h2>{title}</h2>
      </div>
      {visibleFields.length > 0 && (
        <dl className="ai-project-detail__fields">
          {visibleFields.map(({ label, value, render }) => (
            <div className="ai-project-detail__field" key={label}>
              <dt>{label}</dt>
              <dd>{render ? render(value) : Array.isArray(value) ? <ListValue items={value} /> : value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  )
}

function Score({ label, value }) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const boundedValue = Math.min(100, Math.max(0, value))
  return (
    <div className="ai-project-detail__score">
      <span>{label}</span>
      <strong>{value}<small>/100</small></strong>
      <span className="ai-project-detail__score-track" aria-hidden="true">
        <span style={{ width: `${boundedValue}%` }} />
      </span>
    </div>
  )
}

const hasScore = (value) => typeof value === 'number' && Number.isFinite(value)

function HighlightCard({ icon, label, value, detail, progress, href }) {
  return (
    <article className="ai-project-detail__stat-card">
      <SectionIcon title={icon} />
      <span className="ai-project-detail__stat-label">{label}</span>
      <strong className="ai-project-detail__stat-value">{value}</strong>
      {detail && <span className="ai-project-detail__stat-detail">{detail}</span>}
      {typeof progress === 'number' && (
        <span className="ai-project-detail__stat-track" aria-hidden="true">
          <span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </span>
      )}
      {href && <a className="ai-project-detail__stat-link" href={href} target="_blank" rel="noreferrer">Visit live website <span aria-hidden="true">↗</span></a>}
    </article>
  )
}

function DeploymentHighlights({ deployed, audit }) {
  const mobilePerformance = audit.mobile?.categoryScores?.performance
  const desktopPerformance = audit.desktop?.categoryScores?.performance
  const features = deployed.featuresTested
  const featureCount = Array.isArray(features) ? features.length : hasContent(features) ? 1 : null
  const cards = [
    deployed.url && (
      <HighlightCard
        key="website"
        icon="website"
        label="Live website"
        value={(() => {
          try {
            return new URL(deployed.url).hostname
          } catch {
            return deployed.url
          }
        })()}
        href={deployed.url}
      />
    ),
    hasScore(mobilePerformance) && (
      <HighlightCard
        key="mobile"
        icon="mobile"
        label="Mobile performance"
        value={`${Math.round(mobilePerformance)}/100`}
        detail="Lighthouse score"
        progress={mobilePerformance}
      />
    ),
    hasScore(desktopPerformance) && (
      <HighlightCard
        key="desktop"
        icon="desktop"
        label="Desktop performance"
        value={`${Math.round(desktopPerformance)}/100`}
        detail="Lighthouse score"
        progress={desktopPerformance}
      />
    ),
    featureCount !== null && (
      <HighlightCard
        key="features"
        icon="feature"
        label="Features detected"
        value={featureCount}
        detail={featureCount === 1 ? 'website feature' : 'website features'}
      />
    ),
  ].filter(Boolean)

  if (!cards.length) return null

  return (
    <section className="ai-project-detail__highlights" aria-label="Deployment highlights">
      <div className="ai-project-detail__highlights-heading">
        <p>AT A GLANCE</p>
        <h2>Deployment highlights</h2>
      </div>
      <div className="ai-project-detail__stat-grid">{cards}</div>
    </section>
  )
}

function LighthouseDevice({ label, device }) {
  if (!hasContent(device)) return null
  const categoryScores = device.categoryScores || {}

  return (
    <div className="ai-project-detail__device">
      <h3>{label}</h3>
      <div className="ai-project-detail__score-grid">
        <Score label="Performance" value={categoryScores.performance} />
        <Score label="Accessibility" value={categoryScores.accessibility} />
        <Score label="Best practices" value={categoryScores.bestPractices} />
        <Score label="SEO" value={categoryScores.seo} />
      </div>
      {hasContent(device.metrics) && (
        <div className="ai-project-detail__metric-list">
          <h4>Metrics</h4>
          <ul className="ai-project-detail__list">
            {device.metrics.map((metric, index) => (
              <li key={`${metric.name}-${index}`}>
                <strong>{metric.name}:</strong> {metric.value}
                {typeof metric.score === 'number' && ` (score ${Math.round(metric.score * 100)}/100)`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {hasContent(device.issues) && (
        <div className="ai-project-detail__metric-list">
          <h4>Findings</h4>
          <ListValue items={device.issues} />
        </div>
      )}
    </div>
  )
}

function GitHubRepository({ repository, projectName }) {
  const architecture = repository.architecture || {}
  const quality = repository.codeQuality || {}
  const efficiency = repository.efficiency || {}

  return (
    <article className="ai-project-detail__repository">
      <h3>{repository.name || projectName}</h3>
      <DetailSection
        title="Repository information"
        fields={[
          { label: 'Repository name', value: repository.name },
          {
            label: 'Repository URL',
            value: repository.url,
            render: (url) => <a href={url} target="_blank" rel="noreferrer">{url}</a>,
          },
          { label: 'Description', value: repository.describe },
          { label: 'Purpose', value: repository.purpose },
        ]}
      />
      <DetailSection
        title="Architecture analysis"
        fields={[
          { label: 'Architecture pattern', value: architecture.pattern },
          { label: 'Project structure', value: architecture.structure },
          { label: 'Architecture issues', value: architecture.architectureIssues },
        ]}
      />
      {(hasContent(quality) || hasScore(quality.score)) && (
        <DetailSection title="Code quality" fields={[
          { label: 'Strengths', value: quality.strengths },
          { label: 'Issues', value: quality.issues },
        ]}>
          <div className="ai-project-detail__score-grid">
            <Score label="Code quality" value={quality.score} />
          </div>
        </DetailSection>
      )}
      {(hasContent(efficiency) || hasScore(efficiency.performance) || hasScore(efficiency.scalability)) && (
        <DetailSection title="Performance and efficiency" fields={[
          { label: 'Performance issues', value: efficiency.performanceIssues },
          { label: 'Scalability issues', value: efficiency.scalabilityIssues },
        ]}>
          <div className="ai-project-detail__score-grid">
            <Score label="Performance" value={efficiency.performance} />
            <Score label="Scalability" value={efficiency.scalability} />
          </div>
        </DetailSection>
      )}
      <DetailSection title="Security analysis" fields={[
        { label: 'Security issues', value: repository.securityIssues },
      ]} />
      <DetailSection title="Testing recommendations" fields={[
        { label: 'Recommended tests and coverage gaps', value: repository.testingRecommendations },
      ]} />
      <DetailSection title="Suggested improvements" fields={[
        { label: 'Recommendations', value: repository.improvements },
      ]} />
    </article>
  )
}

function ProjectOverview({ project, report, analysisDate }) {
  const repositories = project.Github?.repositories || []
  const mainRepository = repositories[0]

  return (
    <div className="ai-project-detail__content">
      <DetailSection title="Project overview" fields={[
        { label: 'Description', value: mainRepository?.describe },
        { label: 'Purpose', value: mainRepository?.purpose },
        { label: 'Interview report', value: report?.reportTitle },
        { label: 'Target role', value: report?.targetRole },
        { label: 'Analysis date', value: analysisDate && formatDate(analysisDate) },
        { label: 'Available sources', value: [
          project.Github && 'GitHub',
          project.Deployed && 'Deployment',
        ].filter(Boolean) },
      ]} />

      {repositories.some((repository) =>
        hasScore(repository.codeQuality?.score) ||
        hasScore(repository.efficiency?.performance) ||
        hasScore(repository.efficiency?.scalability)
      ) && (
        <DetailSection title="Repository information">
          <div className="ai-project-detail__resource-list">
            {repositories.map((repository, index) => (
              <div className="ai-project-detail__resource" key={repository.url || repository.name || `${project.ProjectName}-repository-${index}`}>
                <strong>{repository.name || project.ProjectName}</strong>
                {repository.url && <a href={repository.url} target="_blank" rel="noreferrer">{repository.url}</a>}
                {repository.describe && <p>{repository.describe}</p>}
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {project.Deployed?.url && (
        <DetailSection title="Deployment website">
          <a href={project.Deployed.url} target="_blank" rel="noreferrer">{project.Deployed.url}</a>
        </DetailSection>
      )}

      {repositories.length > 0 && (
        <DetailSection title="Important scores">
          <div className="ai-project-detail__score-grid">
            {repositories.map((repository, index) => (
              <div className="ai-project-detail__score-set" key={repository.url || repository.name || `${project.ProjectName}-scores-${index}`}>
                {repositories.length > 1 && <h3>{repository.name || `Repository ${index + 1}`}</h3>}
                <Score label="Code quality" value={repository.codeQuality?.score} />
                <Score label="Performance" value={repository.efficiency?.performance} />
                <Score label="Scalability" value={repository.efficiency?.scalability} />
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {hasContent(project.errors) && (
        <DetailSection title="Analysis notes" fields={[
          { label: 'Source notes', value: project.errors },
        ]} />
      )}
    </div>
  )
}

function GitHubAnalysis({ project }) {
  const repositories = project.Github?.repositories || []
  if (!project.Github) return null

  return (
    <div className="ai-project-detail__content">
      <DetailSection title="GitHub analysis" fields={[
        { label: 'Project name', value: project.Github.ProjectName },
      ]} />
      {repositories.map((repository, index) => (
        <GitHubRepository
          key={repository.url || repository.name || `${project.ProjectName}-github-${index}`}
          repository={repository}
          projectName={project.ProjectName}
        />
      ))}
      {hasContent(project.errors) && (
        <DetailSection title="Evidence and limitations" fields={[
          { label: 'Analysis notes', value: project.errors },
        ]} />
      )}
    </div>
  )
}

function DeploymentAnalysis({ project }) {
  const deployed = project.Deployed
  if (!deployed) return null
  const audit = deployed.lighthouseAudit || {}

  return (
    <div className="ai-project-detail__content ai-project-detail__content--deployment">
      <DeploymentHighlights deployed={deployed} audit={audit} />
      <DetailSection title="Website overview" className="ai-project-detail__section--wide" fields={[
        {
          label: 'Deployment URL',
          value: deployed.url,
          render: (url) => <a href={url} target="_blank" rel="noreferrer">{url}</a>,
        },
      ]} />
      <DetailSection title="UI/UX review" fields={[
        { label: 'What works well', value: deployed.uiUxReview?.strengths },
        { label: 'Experience issues', value: deployed.uiUxReview?.issues },
        { label: 'Navigation issues', value: deployed.navigationIssues },
      ]} />
      <DetailSection title="Accessibility" fields={[
        { label: 'Accessibility issues and considerations', value: deployed.accessibilityIssues },
      ]} />
      {(hasContent(deployed.performanceFindings) || hasContent(audit.mobile) || hasContent(audit.desktop)) && (
        <DetailSection title="Performance analysis" className="ai-project-detail__section--wide" fields={[
          { label: 'Performance findings', value: deployed.performanceFindings },
        ]}>
          <div className="ai-project-detail__device-grid">
            <LighthouseDevice label="Mobile Lighthouse audit" device={audit.mobile} />
            <LighthouseDevice label="Desktop Lighthouse audit" device={audit.desktop} />
          </div>
        </DetailSection>
      )}
      <DetailSection title="Features observed" fields={[
        { label: 'Extracted website features', value: deployed.featuresTested },
      ]} />
      <DetailSection title="Suggested improvements" fields={[
        { label: 'UI, performance, and accessibility improvements', value: deployed.improvements },
        { label: 'Lighthouse recommendations', value: audit.recommendations },
      ]} />
      <DetailSection title="Evidence and limitations" className="ai-project-detail__section--wide" fields={[
        { label: 'Analysis limitations', value: deployed.limitations },
      ]} />
      {hasContent(project.errors) && (
        <DetailSection title="Analysis notes" fields={[
          { label: 'Source notes', value: project.errors },
        ]} />
      )}
    </div>
  )
}

export default function ProjectAnalysisDetail() {
  const { projectId = '' } = useParams()
  const { theme } = useTheme()
  const [requestState, setRequestState] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [retry, setRetry] = useState(0)
  const panelRef = useRef(null)

  useEffect(() => {
    let active = true
    if (!isValidObjectId(projectId)) {
      return () => {
        active = false
      }
    }

    GetProjectAnalysisById(projectId)
      .then((response) => {
        if (active) {
          setRequestState({
            projectId,
            retry,
            status: response?.Project ? 'success' : 'error',
            data: response,
            error: response?.Project ? '' : 'Project analysis not found.',
          })
        }
      })
      .catch((loadError) => {
        if (active) {
          setRequestState({
            projectId,
            retry,
            status: 'error',
            error: loadError.response?.data?.msg ||
              'Unable to load this project analysis. It may have been removed or you may not have access.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [projectId, retry])

  const isCurrentRequest = requestState?.projectId === projectId && requestState?.retry === retry
  const loading = isValidObjectId(projectId) && (!isCurrentRequest || requestState.status === 'loading')
  const error = !isValidObjectId(projectId)
    ? 'This project link contains an invalid ID.'
    : isCurrentRequest && requestState.status === 'error'
      ? requestState.error
      : ''
  const projectData = isCurrentRequest && requestState.status === 'success' ? requestState.data : null
  const project = projectData?.Project
  const report = projectData?.report
  const hasGithub = Boolean(project?.Github)
  const hasDeployment = Boolean(project?.Deployed)
  const projectName = project?.ProjectName || 'Project analysis'
  const tabs = [
    { id: 'overview', label: 'Overview', available: true },
    { id: 'github', label: 'GitHub analysis', available: hasGithub },
    { id: 'deployment', label: 'Deployment analysis', available: hasDeployment },
  ].filter((tab) => tab.available)
  const selectedTab = tabs.some((tab) => tab.id === activeTab) ? activeTab : 'overview'

  useEffect(() => {
    if (!project || !panelRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    let cancelled = false
    let animationContext

    import('gsap')
      .then(({ default: gsap }) => {
        if (cancelled || !panelRef.current) return

        animationContext = gsap.context(() => {
          gsap.from('.ai-project-detail__section, .ai-project-detail__repository, .ai-project-detail__device, .ai-project-detail__stat-card', {
            autoAlpha: 0,
            y: 16,
            duration: 0.5,
            stagger: 0.07,
            ease: 'power2.out',
            clearProps: 'opacity,visibility,transform',
          })
          gsap.fromTo(
            '.ai-project-detail__score-track > span, .ai-project-detail__stat-track > span',
            { scaleX: 0, transformOrigin: 'left center' },
            { scaleX: 1, duration: 0.9, stagger: 0.08, delay: 0.2, ease: 'power2.out' },
          )
        }, panelRef)
      })
      .catch((animationError) => {
        console.error('Unable to load project detail animations.', animationError)
      })

    return () => {
      cancelled = true
      animationContext?.revert()
    }
  }, [project, selectedTab])

  return (
    <main className="ir-page ai-library-page ai-project-detail-page" data-theme={theme}>
      <WorkspaceNavigation active="library" />
      <header className="ir-topbar">
        <div className="ir-topbar-context">
          <Link to="/ai-library">AI library</Link>
          <span aria-hidden="true">/</span>
          <strong>{projectName}</strong>
        </div>
        <div className="ir-topbar-actions">
          <Link className="ir-home-link" to="/dashboard#new-assessment">New assessment <span aria-hidden="true">→</span></Link>
          <ToggleTheme />
        </div>
      </header>

      <div className="ir-container">
        <div className="ai-project-detail__back">
          <Link className="ir-home-link" to="/ai-library"><span aria-hidden="true">←</span> Back to AI Library</Link>
        </div>

        {loading && <p className="ir-empty-state" role="status">Loading project analysis...</p>}
        {!loading && error && (
          <section className="ai-library-empty ai-project-detail__error" role="alert">
            <h1>Project analysis unavailable</h1>
            <p>{error}</p>
            {isValidObjectId(projectId) && (
              <button type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
            )}
          </section>
        )}

        {!loading && project && (
          <>
            <section className="ir-report-header ir-report-header--compact ai-project-detail__header">
              <div>
                <p className="ir-report-kicker">PROJECT AUDIT</p>
                <h1>{projectName}</h1>
                {project.Github?.repositories?.[0]?.describe && (
                  <p className="ir-report-subtitle">{project.Github.repositories[0].describe}</p>
                )}
              </div>
              <div className="ai-project-detail__header-meta">
                <span>Analyzed {formatDate(projectData.analysisDate)}</span>
                <div className="ai-library-project-card__sources">
                  {hasGithub && <span className="is-available">GitHub analysis available</span>}
                  {hasDeployment && <span className="is-available">Deployment analysis available</span>}
                </div>
              </div>
            </section>

            <nav className="ai-project-detail__tabs" role="tablist" aria-label="Project analysis sections">
              {tabs.map((tab) => (
                <button
                  type="button"
                  role="tab"
                  id={`project-tab-${tab.id}`}
                  aria-selected={selectedTab === tab.id}
                  aria-controls="project-analysis-panel"
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div
              ref={panelRef}
              className="ai-project-detail__panel"
              id="project-analysis-panel"
              role="tabpanel"
              aria-labelledby={`project-tab-${selectedTab}`}
              tabIndex={0}
            >
              {selectedTab === 'overview' && (
                <ProjectOverview
                  project={project}
                  report={report}
                  analysisDate={projectData.analysisDate}
                />
              )}
              {selectedTab === 'github' && <GitHubAnalysis project={project} />}
              {selectedTab === 'deployment' && <DeploymentAnalysis project={project} />}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
