import { useCallback, useEffect, useRef, useState } from 'react'
import { UseAiReport } from '../hook/UseAiReport.js'
import '../styles/project-analysis.scss'

function hasSourceErrors(project, source) {
	const errorSources = source === 'deployed' ? ['deployed', 'lighthouse'] : ['github']
	return project?.errors?.some((error) => {
		const errorSource = typeof error?.source === 'string' ? error.source.toLowerCase() : ''
		return errorSources.some((candidate) => errorSource.startsWith(candidate))
	}) ?? false
}

function FindingsList({ title, items, emptyLabel = 'No findings returned.' }) {
	return (
		<section className="ir-project-findings__group">
			<h4>{title}</h4>
			{items?.length ? (
				<ul>{items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>
			) : (
				<p className="ir-project-findings__empty">{emptyLabel}</p>
			)}
		</section>
	)
}

function Score({ label, value }) {
	if (typeof value !== 'number') return null

	return (
		<div className="ir-project-score">
			<span>{label}</span>
			<strong>{value}<small>/100</small></strong>
			<div className="ir-project-score__track" aria-label={`${label}: ${value} out of 100`}>
				<span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
			</div>
		</div>
	)
}

export function ProjectResult({ project, availableProject, actions }) {
	const analysis = project?.analysis || project || {}
	const github = analysis.Github
	const deployed = analysis.Deployed
	const repositories = github?.repositories || []
	const projectName = project?.ProjectName || availableProject?.name || 'Project'

	return (
		<article className="ir-project-result">
			<header className="ir-project-result__header">
				<div>
					<p className="ir-project-result__eyebrow">RESUME PROJECT</p>
					<h3>{projectName}</h3>
				</div>
				<div className="ir-project-result__sources">
					{github && <span>GitHub review</span>}
					{deployed && <span>Deployment review</span>}
					{!github && !deployed && <span>{availableProject ? 'Not analyzed yet' : 'Review unavailable'}</span>}
				</div>
				{actions}
			</header>

			{availableProject?.githubUrl && (
				<a className="ir-project-available__link" href={availableProject.githubUrl} target="_blank" rel="noreferrer">Open repository</a>
			)}
			{availableProject?.deployedUrl && (
				<a className="ir-project-available__link" href={availableProject.deployedUrl} target="_blank" rel="noreferrer">Open live site</a>
			)}
			{availableProject && !availableProject.githubUrl && !availableProject.deployedUrl && (
				<p className="ir-project-available__missing">No repository or deployed-site link was matched to this project.</p>
			)}

			{repositories.map((repository) => (
				<section className="ir-project-repository" key={repository.url || repository.name}>
					<div className="ir-project-repository__heading">
						<div>
							<p className="ir-project-result__eyebrow">REPOSITORY</p>
							<h4>{repository.name}</h4>
						</div>
						{repository.url && <a href={repository.url} target="_blank" rel="noreferrer">Open GitHub <span aria-hidden="true">↗</span></a>}
					</div>
					{repository.describe && <p className="ir-project-repository__description">{repository.describe}</p>}
					{repository.purpose && <p className="ir-project-repository__purpose">{repository.purpose}</p>}

					<div className="ir-project-scores">
						<Score label="Code quality" value={repository.codeQuality?.score} />
						<Score label="Performance" value={repository.efficiency?.performance} />
						<Score label="Scalability" value={repository.efficiency?.scalability} />
					</div>

					<div className="ir-project-findings">
						<FindingsList title="Architecture" items={[
							repository.architecture?.pattern,
							repository.architecture?.structure,
							...(repository.architecture?.architectureIssues || []),
						].filter(Boolean)} />
						<FindingsList title="Strengths" items={repository.codeQuality?.strengths} />
						<FindingsList title="Code quality issues" items={repository.codeQuality?.issues} />
						<FindingsList title="Performance and scalability" items={[
							...(repository.efficiency?.performanceIssues || []),
							...(repository.efficiency?.scalabilityIssues || []),
						]} />
						<FindingsList title="Security" items={repository.securityIssues} />
						<FindingsList title="Testing recommendations" items={repository.testingRecommendations} />
						<FindingsList title="Suggested improvements" items={repository.improvements} />
					</div>
				</section>
			))}

			{deployed && (
				<section className="ir-project-deployed">
					<div className="ir-project-repository__heading">
						<div>
							<p className="ir-project-result__eyebrow">LIVE DEPLOYMENT</p>
							<h4>Product experience review</h4>
						</div>
						<a href={deployed.url} target="_blank" rel="noreferrer">Visit site <span aria-hidden="true">↗</span></a>
					</div>
					<div className="ir-project-findings">
						<FindingsList title="What works well" items={deployed.uiUxReview?.strengths} />
						<FindingsList title="Experience issues" items={[
							...(deployed.uiUxReview?.issues || []),
							...(deployed.navigationIssues || []),
						]} />
						<FindingsList title="Accessibility considerations" items={deployed.accessibilityIssues} />
						<FindingsList title="Performance findings" items={deployed.performanceFindings} />
						<FindingsList title="Features observed" items={deployed.featuresTested} />
						<FindingsList title="Suggested improvements" items={deployed.improvements} />
						<FindingsList title="Evidence limitations" items={deployed.limitations} />
					</div>
				</section>
			)}

			{project?.errors?.length > 0 && (
				<div className="ir-project-source-errors" role="note">
					<strong>Some sources could not be reviewed.</strong>
					{project.errors.map((error, index) => (
						<p key={`${error.source}-${index}`}>{error.source}: {error.message}</p>
					))}
				</div>
			)}
		</article>
	)
}

export default function ProjectAnalysisSection({ reportId, discoveryRequest, onDiscoveryComplete }) {
	const {
		AnalysisProject,
		HandleGetAvailableProjects,
		HandleGetProjectAnalysis,
		HandleProjectAnalysisReport,
	} = UseAiReport()
	const [discovery, setDiscovery] = useState({ reportId: null, projects: [] })
	const [loadedReportId, setLoadedReportId] = useState(null)
	const [discoveringReportId, setDiscoveringReportId] = useState(null)
	const [analyzingKey, setAnalyzingKey] = useState('')
	const [errorState, setErrorState] = useState({ reportId: null, message: '' })
	const processedDiscoveryRequest = useRef(0)
	const availableProjects = discovery.reportId === reportId ? discovery.projects : []
	const hasDiscoveredProjects = discovery.reportId === reportId
	const discovering = discoveringReportId === reportId
	const isAnalyzing = analyzingKey.startsWith(`${reportId}:`)
	const error = errorState.reportId === reportId ? errorState.message : ''
	const setError = (message) => setErrorState({ reportId, message })

	useEffect(() => {
		let active = true

		HandleGetProjectAnalysis(reportId).then((result) => {
			if (!active) return
			setLoadedReportId(reportId)
			if (!result?.success) {
				setErrorState({
					reportId,
					message: result?.message || 'Saved project analysis could not be loaded.',
				})
			}
		})

		return () => {
			active = false
		}
	}, [HandleGetProjectAnalysis, reportId])

	const handleFindProjects = useCallback(async () => {
		if (discoveringReportId === reportId) return

		setDiscoveringReportId(reportId)
		setErrorState({ reportId, message: '' })

		try {
			const result = await HandleGetAvailableProjects(reportId)
			if (result?.success) {
				setDiscovery({ reportId, projects: result.projects || [] })
			} else {
				setErrorState({
					reportId,
					message: result?.message || 'Projects could not be found. Please try again.',
				})
			}
		} finally {
			setDiscoveringReportId(null)
			onDiscoveryComplete?.(false)
		}
	}, [HandleGetAvailableProjects, discoveringReportId, onDiscoveryComplete, reportId])

	useEffect(() => {
		if (
			discoveryRequest?.reportId !== reportId
			|| discoveryRequest.requestId <= processedDiscoveryRequest.current
		) {
			return
		}

		processedDiscoveryRequest.current = discoveryRequest.requestId
		void handleFindProjects()
	}, [discoveryRequest, handleFindProjects, reportId])

	const handleAnalyzeProject = async (project, source) => {
		const key = `${reportId}:${project.name}:${source}`
		setAnalyzingKey(key)
		setError('')

		try {
			const result = await HandleProjectAnalysisReport(reportId, project.name, source)
			if (!result?.success) {
				setError(result?.message || 'Project analysis failed. Please try again.')
			}
		} finally {
			setAnalyzingKey('')
		}
	}

	const savedAnalysisProjects = loadedReportId === reportId ? AnalysisProject || [] : []
	const analyzedByName = new Map(
		savedAnalysisProjects.map((project) => [
			project.ProjectName?.trim().toLowerCase(),
			project,
		]),
	)
	const hasRun = savedAnalysisProjects.length > 0
	const savedProjectsForReport = savedAnalysisProjects.map((project) => ({
		name: project.ProjectName,
		githubUrl: project.Github?.repositories?.[0]?.url || null,
		deployedUrl: project.Deployed?.url || null,
	}))
	const projectsToShow = hasDiscoveredProjects
		? [
			...availableProjects,
			...savedProjectsForReport.filter((savedProject) => !availableProjects.some(
				(project) => project.name?.trim().toLowerCase() === savedProject.name?.trim().toLowerCase(),
			)),
		]
		: savedProjectsForReport

	return (
		<section className="ir-project-analysis" aria-labelledby="ir-project-analysis-title">
			<header className="ir-project-analysis__intro">
				<div>
					<p className="ir-project-analysis__kicker">PORTFOLIO REVIEW</p>
					<h2 id="ir-project-analysis-title">Project analysis</h2>
					<p>Find projects in the uploaded resume, then choose whether to review linked source code or a live deployment.</p>
				</div>
				<button type="button" onClick={handleFindProjects} disabled={discovering || isAnalyzing}>
					{discovering ? 'Finding projects…' : hasDiscoveredProjects ? 'Refresh project list' : 'Find projects'}
				</button>
			</header>

			{error && <p className="ir-project-analysis__error" role="alert">{error}</p>}

			{discovering && (
				<div className="ir-project-analysis__status" role="status">
					<span className="ir-project-analysis__spinner" aria-hidden="true" />
					<div><strong>Finding resume projects</strong><p>Matching project names with the repository and deployment links in your resume.</p></div>
				</div>
			)}

			{!discovering && hasDiscoveredProjects && projectsToShow.length === 0 && (
				<div className="ir-project-analysis__empty">
					<span aria-hidden="true">↗</span>
					<h3>No projects found</h3>
					<p>No project names could be identified in the resume.</p>
				</div>
			)}

			{!discovering && projectsToShow.length > 0 && (
				<>
					<div className="ir-project-analysis__summary">
						<strong>{projectsToShow.length}</strong>
						<span>{projectsToShow.length === 1 ? 'project found' : 'projects found'}</span>
					</div>
					<div className="ir-project-analysis__results">
						{projectsToShow.map((project, index) => {
							const savedAnalysis = analyzedByName.get(project.name?.trim().toLowerCase())
							const githubKey = `${reportId}:${project.name}:github`
							const deployedKey = `${reportId}:${project.name}:deployed`
							const githubNeedsRetry = hasSourceErrors(savedAnalysis, 'github')
							const deployedNeedsRetry = hasSourceErrors(savedAnalysis, 'deployed')

							return (
								<ProjectResult
									key={`${project.name}-${index}`}
									project={savedAnalysis}
									availableProject={project}
									actions={(
										<div className="ir-project-available__actions">
											<button
												type="button"
												disabled={!project.githubUrl || Boolean(analyzingKey) || (Boolean(savedAnalysis?.Github) && !githubNeedsRetry)}
												onClick={() => handleAnalyzeProject(project, 'github')}
											>
												{analyzingKey === githubKey ? 'Reviewing GitHub…' : githubNeedsRetry ? 'Retry GitHub review' : savedAnalysis?.Github ? 'GitHub reviewed' : 'Review GitHub'}
											</button>
											<button
												type="button"
												disabled={!project.deployedUrl || Boolean(analyzingKey) || (Boolean(savedAnalysis?.Deployed) && !deployedNeedsRetry)}
												onClick={() => handleAnalyzeProject(project, 'deployed')}
											>
												{analyzingKey === deployedKey ? 'Reviewing site…' : deployedNeedsRetry ? 'Retry site review' : savedAnalysis?.Deployed ? 'Site reviewed' : 'Review live site'}
											</button>
										</div>
									)}
								/>
							)
						})}
					</div>
				</>
			)}

			{!discovering && !hasDiscoveredProjects && !hasRun && (
				<div className="ir-project-analysis__empty">
					<span aria-hidden="true">↗</span>
					<h3>Explore your resume projects</h3>
					<p>Find project names and matching links before choosing which source to review.</p>
				</div>
			)}
		</section>
	)
}
