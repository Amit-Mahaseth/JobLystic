import { useEffect, useRef } from 'react'
import { useProcessing } from '../contexts/Processing.Context.jsx'
import '../styles/global-processing.scss'

const resumeAnalysisSteps = [
  ['Read your resume', 'Extracting experience and skills'],
  ['Match the target role', 'Comparing your profile with role requirements'],
  ['Find strengths and gaps', 'Preparing focused recommendations'],
  ['Build your interview report', 'Saving your report and next steps'],
]

const resumeBuilderSteps = [
  ['Load your report', 'Using your saved role and resume details'],
  ['Research the role', 'Gathering company and position context'],
  ['Tailor your content', 'Preparing resume sections for the role'],
  ['Render your PDF', 'Saving your finished resume'],
]

const projectDiscoverySteps = [
  ['Load resume links', 'Checking project details and source links'],
  ['Find your projects', 'Matching repositories and deployed sites'],
  ['Save project list', 'Preparing projects for review'],
]

const projectReviewSteps = [
  ['Load project sources', 'Checking the selected review target'],
  ['Inspect project evidence', 'Reviewing the repository or live website'],
  ['Evaluate key areas', 'Checking architecture, quality and security'],
  ['Save your findings', 'Adding results to your project analysis'],
]

function getProcessingView(operation) {
  const kind = operation?.kind || 'resume-analysis'

  if (kind === 'resume-builder') {
    return {
      kind,
      label: 'RESUME BUILDER',
      steps: resumeBuilderSteps,
    }
  }

  if (kind === 'project-analysis') {
    const isDiscovery = operation.phase === 'discovery'
    return {
      kind,
      label: isDiscovery ? 'PROJECT DISCOVERY' : 'PROJECT ANALYSIS',
      steps: isDiscovery ? projectDiscoverySteps : projectReviewSteps,
    }
  }

  return {
    kind: 'resume-analysis',
    label: 'RESUME ANALYSIS',
    steps: resumeAnalysisSteps,
  }
}

function getActiveStep(operation) {
  const message = String(operation?.progressMessage ?? operation?.message ?? '').toLowerCase()

  if (operation?.kind === 'resume-builder') {
    if (message.includes('saving')) return 3
    if (message.includes('generating') || message.includes('pdf')) return 2
    if (message.includes('researching')) return 1
    return 0
  }

  if (operation?.kind === 'project-analysis') {
    if (operation.phase === 'discovery') {
      if (message.includes('saving')) return 2
      if (message.includes('finding')) return 1
      return 0
    }

    if (message.includes('saving')) return 3
    if (message.includes('reviewing')) return 2
    if (message.includes('finding')) return 1
    return 0
  }

  if (message.includes('saving')) return 3
  if (message.includes('generating')) return 2
  if (message.includes('preparing')) return 1
  return 0
}

function ResumeAnalysisScene() {
  return (
    <div className="global-processing__scene global-processing__scene--resume-analysis" aria-hidden="true">
      <div className="processing-resume">
        <div className="processing-resume__identity">
          <span />
          <div><i /><i /></div>
          <b>PDF</b>
        </div>
        <div className="processing-resume__section">
          <strong>EXPERIENCE</strong>
          <i /><i /><i />
        </div>
        <div className="processing-resume__section">
          <strong>SKILLS</strong>
          <div className="processing-resume__chips"><i /><i /><i /></div>
        </div>
        <div className="processing-resume__section">
          <strong>PROJECTS</strong>
          <i /><i />
        </div>
        <span className="processing-resume__scan" />
      </div>
      <div className="processing-analysis-card">
        <span className="processing-analysis-card__icon">↗</span>
        <strong>ROLE ALIGNMENT</strong>
        <i /><i />
        <span>Skills · Experience · Gaps</span>
      </div>
    </div>
  )
}

function ResumeBuilderScene({ companyName }) {
  return (
    <div className="global-processing__scene global-processing__scene--resume-builder" aria-hidden="true">
      <div className="processing-builder-paper">
        <div className="processing-builder-paper__header">
          <div><i /><i /></div>
          <b>PDF</b>
        </div>
        <strong>TAILORED RESUME</strong>
        <span>{companyName ? `Prepared for ${companyName}` : 'Preparing your next opportunity'}</span>
        <div className="processing-builder-paper__divider" />
        <small>PROFESSIONAL SUMMARY</small>
        <i /><i /><i />
        <small>EXPERIENCE</small>
        <i /><i /><i />
        <small>CORE SKILLS</small>
        <div className="processing-builder-paper__skills"><i /><i /><i /><i /></div>
        <span className="processing-builder-paper__stamp">LIVE PREVIEW</span>
      </div>
      <div className="processing-builder-orbit"><span>CONTENT</span><span>FORMAT</span><span>PDF</span></div>
    </div>
  )
}

function ProjectDiscoveryScene() {
  return (
    <div className="global-processing__scene global-processing__scene--project-discovery" aria-hidden="true">
      <div className="processing-project-list">
        <div className="processing-project-list__header"><span /><i /><i /><i /></div>
        <div className="processing-project-list__item"><b>01</b><span /><i /></div>
        <div className="processing-project-list__item"><b>02</b><span /><i /></div>
        <div className="processing-project-list__item"><b>03</b><span /><i /></div>
        <div className="processing-project-list__sources"><span>GitHub</span><span>Live site</span><span>Resume links</span></div>
      </div>
      <div className="processing-project-link" />
    </div>
  )
}

function ProjectReviewScene({ projectName, source }) {
  const sourceLabel = source === 'github' ? 'GITHUB REPOSITORY' : 'DEPLOYED WEBSITE'

  return (
    <div className="global-processing__scene global-processing__scene--project-review" aria-hidden="true">
      <div className="processing-code-window">
        <div className="processing-code-window__header">
          <span /><span /><span />
          <strong>{projectName || 'Your project'}</strong>
        </div>
        <div className="processing-code-window__file"><b>{sourceLabel}</b><span>Review in progress</span></div>
        <div className="processing-code-window__code">
          <i><b>01</b><span /></i>
          <i><b>02</b><span /></i>
          <i><b>03</b><span /></i>
          <i><b>04</b><span /></i>
          <i><b>05</b><span /></i>
          <i><b>06</b><span /></i>
        </div>
        <div className="processing-code-window__areas"><span>Architecture</span><span>Quality</span><span>Security</span></div>
      </div>
      <div className="processing-project-scan" />
    </div>
  )
}

function ProcessingScene({ operation }) {
  if (operation?.kind === 'resume-builder') {
    return <ResumeBuilderScene companyName={operation.context?.companyName} />
  }

  if (operation?.kind === 'project-analysis') {
    return operation.phase === 'discovery'
      ? <ProjectDiscoveryScene />
      : <ProjectReviewScene projectName={operation.context?.projectName} source={operation.context?.source} />
  }

  return <ResumeAnalysisScene />
}

export default function GlobalProcessingOverlay() {
  const { operation, isProcessing } = useProcessing()
  const dialogRef = useRef(null)
  const previousFocus = useRef(null)
  const isCompleted = operation?.status === 'completed'
  const isFailed = operation?.status === 'failed'
  const view = getProcessingView(operation)
  const activeStep = getActiveStep(operation)

  useEffect(() => {
    if (!isProcessing) return undefined

    const previousBodyOverflow = document.body.style.overflow
    const previousDocumentOverflow = document.documentElement.style.overflow
    previousFocus.current = document.activeElement
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    dialogRef.current?.focus()

    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousDocumentOverflow
      if (previousFocus.current instanceof HTMLElement && previousFocus.current.isConnected) {
        previousFocus.current.focus()
      }
    }
  }, [isProcessing])

  return (
    <div
      className={`global-processing global-processing--${view.kind}${isProcessing ? ' is-active' : ''}${isCompleted ? ' is-completed' : ''}${isFailed ? ' is-failed' : ''}`}
      inert={!isProcessing}
    >
      <section
        className="global-processing__card"
        ref={dialogRef}
        role={isProcessing ? 'alertdialog' : undefined}
        aria-modal={isProcessing ? 'true' : undefined}
        aria-labelledby="global-processing-title"
        aria-describedby="global-processing-detail global-processing-message"
        tabIndex={-1}
      >
        <header className="global-processing__header">
          <div className="global-processing__heading">
            <p className="global-processing__eyebrow">{view.label}</p>
            <h2 id="global-processing-title">{operation?.title}</h2>
            <p id="global-processing-detail" className="global-processing__detail">{operation?.message}</p>
          </div>
          <span className="global-processing__status">
            <i aria-hidden="true" />
            {isCompleted ? 'Done' : isFailed ? 'Failed' : 'Live'}
          </span>
        </header>

        {!isFailed && (
          <div className="global-processing__progress" role="progressbar" aria-label="Processing" aria-valuetext={isCompleted ? 'Completed' : 'In progress'}>
            <span />
          </div>
        )}

        <div className="global-processing__body">
          <ProcessingScene operation={operation} />

          <div className="global-processing__activity">
            <div className="global-processing__activity-heading">
              <span>WORKFLOW</span>
              <strong>{operation?.phase === 'discovery' ? 'Finding project sources' : 'Current activity'}</strong>
            </div>
            <ol className="global-processing__steps">
              {view.steps.map(([title, detail], index) => {
                const isStepComplete = isCompleted || index < activeStep
                const isStepActive = !isCompleted && index === activeStep
                const state = isStepComplete ? 'done' : isStepActive ? (isFailed ? 'failed' : 'active') : 'pending'

                return (
                  <li className={`global-processing__step is-${state}`} key={title} aria-current={isStepActive && !isFailed ? 'step' : undefined}>
                    <span className="global-processing__step-marker" aria-hidden="true">
                      {isStepComplete ? '✓' : isStepActive && !isFailed ? '' : isStepActive && isFailed ? '!' : ''}
                    </span>
                    <span className="global-processing__step-copy">
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </span>
                  </li>
                )
              })}
            </ol>
            <p id="global-processing-message" className="global-processing__message" role="status">
              {isCompleted
                ? 'Your result is ready.'
                : isFailed
                  ? operation?.message || 'This operation could not be completed.'
                  : 'Keep this window open while your result is being prepared.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
