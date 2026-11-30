import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UseAuth } from '../Features/Auth/hook/UseAuth.js'
import BrandLogo from '../components/BrandLogo.jsx'
import BeforeAfter from '../components/BeforeAfter.jsx'
import '../styles/landing.scss'

const faqs = [
  ['What file formats can I upload?', 'Resumes are uploaded as PDF.'],
  ['Do I need a deployed URL for project analysis?', 'No. A GitHub URL is enough; a deployed URL adds a live UI/UX, accessibility and performance review.'],
  ['What does my career report include?', 'A career readiness score and level, role alignment, prioritized skill gaps, and technical and behavioral interview questions.'],
  ['Can I export my resume?', 'Yes. Build it from your report, edit it with a live preview, choose a template, and export it as a PDF.'],
]

const technicalQuestions = [
  ['Technical Q1', 'How would you design a REST API for orders?', 'Start with clear resources and HTTP verbs, then cover validation, pagination, idempotent writes, status codes and API versioning.'],
  ['Technical Q2', 'How would you secure a Node.js API?', 'Use authentication and authorization, validate every input, protect secrets, add rate limits, and keep dependencies and dependencies up to date.'],
  ['Technical Q3 · Skill gap', 'How would you containerize a Node.js service?', 'Use a slim base image, copy package files for caching, install production dependencies and run the process as a non-root user.'],
]

const behavioralQuestions = [
  ['Behavioral Q1', 'Tell me about a time you debugged a hard issue.', 'Use STAR: explain the situation, your responsibility, the evidence and steps you used to isolate the cause, and the measurable result.'],
  ['Behavioral Q2', 'Describe a disagreement with a teammate.', 'Show that you listened, backed your view with evidence, and helped the team reach a decision they could commit to.'],
  ['Behavioral Q3', 'Why do you want this role?', 'Connect two or three job requirements to projects you have built, then explain what you want to learn next at the company.'],
]

const isValidGithubRepository = (value) => {
  try {
    const url = new URL(String(value || ''))
    return url.protocol === 'https:' &&
      url.hostname === 'github.com' &&
      url.pathname.split('/').filter(Boolean).length === 2
  } catch {
    return false
  }
}

function Progress({ label, value, warm = false }) {
  return (
    <div className="jl-progress">
      <div className="jl-progress-label"><span>{label}</span><strong>{value}%</strong></div>
      <div className="jl-progress-track"><div className={warm ? 'jl-progress-fill warm' : 'jl-progress-fill'} style={{ width: `${value}%` }} /></div>
    </div>
  )
}

export default function Landing() {
  const { user, loading, HandleLogout } = UseAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [heroTab, setHeroTab] = useState(0)
  const [questionTab, setQuestionTab] = useState('technical')
  const [openQuestion, setOpenQuestion] = useState(0)
  const [openFaq, setOpenFaq] = useState(0)
  const [workspace, setWorkspace] = useState(0)
  const [resumeName, setResumeName] = useState('Amit')
  const [targetRole, setTargetRole] = useState('Full-Stack Developer')
  const [template, setTemplate] = useState(0)
  const [fileName, setFileName] = useState('')
  const [formError, setFormError] = useState('')
  const [reviewScope, setReviewScope] = useState(['Architecture', 'Code quality', 'Security', 'Performance', 'Testing'])
  const [resumeScan, setResumeScan] = useState(100)
  const [projectScan, setProjectScan] = useState(100)
  const [builderProgress, setBuilderProgress] = useState(100)
  const [activeSkill, setActiveSkill] = useState('')
  const [activeMetric, setActiveMetric] = useState('')
  const [journeyPoint, setJourneyPoint] = useState(3)
  const [exportProgress, setExportProgress] = useState(-1)
  const [answerLength, setAnswerLength] = useState(0)
  const [logoutError, setLogoutError] = useState('')
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const questions = questionTab === 'technical' ? technicalQuestions : behavioralQuestions
  const currentAnswer = questions[openQuestion]?.[2] || ''

  const goToWorkspace = (index, section, intake = {}) => {
    setWorkspace(index)
    const landingIntake = { source: 'landing-intake', ...intake }
    if (user) {
      navigate(`/dashboard#${section}`, { state: landingIntake })
    } else {
      navigate('/login', { state: { from: `/dashboard#${section}`, landingIntake } })
    }
  }

  const handleResumeSubmit = (event) => {
    event.preventDefault()
    setFormError('')
    const formData = new FormData(event.currentTarget)
    const resumeFile = formData.get('resume')
    if (!(resumeFile instanceof File)) {
      setFormError('Choose a PDF resume first. You can upload it in your dashboard.')
      return
    }
    if (resumeFile.size > 3 * 1024 * 1024) {
      setFormError('PDF must be 3 MB or smaller.')
      return
    }
    goToWorkspace(0, 'new-assessment', {
      resumeFile,
      jobDescription: String(formData.get('jobDescription') || ''),
      selfDescription: `Target role: ${String(formData.get('targetRole') || '').trim()}`,
    })
  }

  const handleResumeFileChange = (event) => {
    const file = event.target.files?.[0]
    setFormError('')
    if (!file) {
      setFileName('')
      return
    }
    if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf')) {
      setFileName('')
      event.target.value = ''
      setFormError('Please choose a PDF file.')
      return
    }
    setFileName(file.name)
  }

  const handleProjectSubmit = (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const repository = formData.get('repository')
    const deployed = formData.get('deployed')
    if (!isValidGithubRepository(repository)) {
      setFormError('Enter a valid public GitHub repository URL.')
      return
    }
    if (deployed) {
      try {
        const url = new URL(deployed)
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported URL protocol')
      } catch {
        setFormError('Enter a valid deployed website URL or leave it blank.')
        return
      }
    }
    setFormError('')
    goToWorkspace(1, 'project-analyzer', {
      repository: String(repository),
      deployedUrl: String(deployed || ''),
      reviewScope,
    })
  }

  const startPdfDemo = () => {
    if (exportProgress >= 0 && exportProgress < 100) return
    setExportProgress(0)
  }

  useEffect(() => {
    if (resumeScan >= 100) return undefined
    const timer = window.setInterval(() => setResumeScan((progress) => Math.min(100, progress + 2)), 40)
    return () => window.clearInterval(timer)
  }, [resumeScan])

  useEffect(() => {
    if (projectScan >= 100) return undefined
    const timer = window.setInterval(() => setProjectScan((progress) => Math.min(100, progress + 2)), 40)
    return () => window.clearInterval(timer)
  }, [projectScan])

  useEffect(() => {
    if (builderProgress >= 100) return undefined
    const timer = window.setInterval(() => setBuilderProgress((progress) => Math.min(100, progress + 2)), 80)
    return () => window.clearInterval(timer)
  }, [builderProgress])

  useEffect(() => {
    if (exportProgress < 0 || exportProgress >= 100) return undefined
    const timer = window.setInterval(() => setExportProgress((progress) => Math.min(100, progress + 5)), 90)
    return () => window.clearInterval(timer)
  }, [exportProgress])


  useEffect(() => {
    const answer = currentAnswer
    if (prefersReducedMotion) return undefined
    let length = 0
    const timer = window.setInterval(() => {
      length = Math.min(answer.length, length + 4)
      setAnswerLength(length)
      if (length >= answer.length) window.clearInterval(timer)
    }, 22)
    return () => window.clearInterval(timer)
  }, [currentAnswer, prefersReducedMotion])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const page = document.querySelector('.jl-page')
    if (!page) return undefined

    page.classList.add('jl-motion-ready')

    const revealItems = Array.from(page.querySelectorAll(
      '.jl-section-heading, .jl-step, .jl-feature-copy, .jl-feature-stage, .jl-difference-heading, .jl-before-after, .jl-interview-heading, .jl-question-layout, .jl-readiness-grid article, .jl-why-list article, .jl-faq-grid > *, .jl-workspace-panel, .jl-cta-card'
    ))

    revealItems.forEach((item, index) => {
      item.classList.add('jl-reveal')
      item.style.setProperty('--jl-reveal-delay', `${(index % 4) * 80}ms`)
    })

    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('jl-revealed')
          revealObserver.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -40px' })

    revealItems.forEach((item) => revealObserver.observe(item))

    const startedDemos = new Set()
    const demoObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || startedDemos.has(entry.target)) return
        startedDemos.add(entry.target)
        if (!reduceMotion && entry.target.classList.contains('resume-stage')) setResumeScan(0)
        if (!reduceMotion && entry.target.classList.contains('project-stage')) setProjectScan(0)
        if (!reduceMotion && entry.target.classList.contains('builder-stage')) setBuilderProgress(0)
      })
    }, { threshold: 0.35 })
    page.querySelectorAll('.resume-stage, .project-stage, .builder-stage').forEach((stage) => demoObserver.observe(stage))

    const nav = page.querySelector('.jl-nav')
    const howSection = page.querySelector('.jl-how')
    const howLine = page.querySelector('.jl-how-line')
    const parallaxItems = Array.from(page.querySelectorAll('[data-parallax]'))
    const navLinks = Array.from(page.querySelectorAll('.jl-nav-links a'))
    const sectionElements = ['top', 'features', 'how', 'why', 'faq'].map((id) =>
      id === 'top' ? page.querySelector('.jl-hero') : document.getElementById(id)
    )
    let scrollFrame = 0
    const updateScrollEffects = () => {
      scrollFrame = 0
      const viewportHeight = window.innerHeight
      const scrollY = window.scrollY
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const progress = scrollable > 0 ? scrollY / scrollable : 0
      const howRect = howSection && howLine && !reduceMotion ? howSection.getBoundingClientRect() : null
      const parallaxOffsets = reduceMotion ? [] : parallaxItems.map((item) => {
        const rect = item.getBoundingClientRect()
        return (rect.top + rect.height / 2 - viewportHeight / 2) * -0.08
      })
      let activeIndex = 0
      if (!reduceMotion) {
        sectionElements.forEach((section, index) => {
          if (section && section.getBoundingClientRect().top < viewportHeight * 0.42) activeIndex = index
        })
      }

      if (nav) nav.classList.toggle('is-scrolled', scrollY > 12)
      page.style.setProperty('--jl-scroll-progress', `${Math.max(0, Math.min(100, progress * 100))}%`)
      if (howRect && howLine) {
        const lineProgress = Math.max(0, Math.min(1, (viewportHeight * 0.8 - howRect.top) / (howRect.height * 0.8)))
        howLine.style.transform = `scaleX(${lineProgress})`
      }

      if (!reduceMotion) {
        parallaxItems.forEach((item, index) => {
          item.style.transform = `translate3d(0, ${parallaxOffsets[index].toFixed(1)}px, 0)`
        })
        navLinks.forEach((link, index) => link.classList.toggle('on', index === activeIndex))
      }
    }

    const onScroll = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollEffects)
    }

    const onPointerMove = (event) => {
      if (reduceMotion) return
      const hero = page.querySelector('.jl-hero')
      const target = event.target.closest('.jl-tilt')
      const magnetic = event.target.closest('.jl-magnetic')
      const heroRect = hero?.getBoundingClientRect()
      const targetRect = target?.getBoundingClientRect()
      const magneticRect = magnetic?.getBoundingClientRect()

      if (heroRect) {
        hero.style.setProperty('--jl-mx', `${event.clientX - heroRect.left}px`)
        hero.style.setProperty('--jl-my', `${event.clientY - heroRect.top}px`)
      }
      if (targetRect) {
        const px = (event.clientX - targetRect.left) / targetRect.width - 0.5
        const py = (event.clientY - targetRect.top) / targetRect.height - 0.5
        target.style.setProperty('--jl-tilt-x', `${py * -5}deg`)
        target.style.setProperty('--jl-tilt-y', `${px * 5}deg`)
        target.style.setProperty('--jl-mx', `${event.clientX - targetRect.left}px`)
        target.style.setProperty('--jl-my', `${event.clientY - targetRect.top}px`)
      }
      if (magneticRect) {
        const x = (event.clientX - (magneticRect.left + magneticRect.width / 2)) * 0.18
        const y = (event.clientY - (magneticRect.top + magneticRect.height / 2)) * 0.22
        magnetic.style.setProperty('--jl-magnet-x', `${x.toFixed(1)}px`)
        magnetic.style.setProperty('--jl-magnet-y', `${y.toFixed(1)}px`)
      }
    }

    const resetTilt = (event) => {
      const target = event.target.closest('.jl-tilt')
      if (target && !(event.relatedTarget && target.contains(event.relatedTarget))) {
        target.style.setProperty('--jl-tilt-x', '0deg')
        target.style.setProperty('--jl-tilt-y', '0deg')
      }
      const magnetic = event.target.closest('.jl-magnetic')
      if (magnetic && !(event.relatedTarget && magnetic.contains(event.relatedTarget))) {
        magnetic.style.setProperty('--jl-magnet-x', '0px')
        magnetic.style.setProperty('--jl-magnet-y', '0px')
      }
    }

    page.querySelectorAll('.jl-step, .jl-feature-stage, .jl-before-after, .jl-question-list button, .jl-readiness-grid article').forEach((item) => {
      item.classList.add('jl-tilt')
    })
    page.querySelectorAll('.jl-button').forEach((button) => button.classList.add('jl-magnetic'))
    page.addEventListener('pointermove', onPointerMove)
    page.addEventListener('pointerout', resetTilt)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', updateScrollEffects)
    updateScrollEffects()

    return () => {
      revealObserver.disconnect()
      demoObserver.disconnect()
      page.removeEventListener('pointermove', onPointerMove)
      page.removeEventListener('pointerout', resetTilt)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', updateScrollEffects)
      page.classList.remove('jl-motion-ready')
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame)
    }
  }, [])

  const handleLogout = async () => {
    setLogoutError('')
    const result = await HandleLogout()
    if (!result.success) setLogoutError(result.message)
  }

  return (
    <main className="jl-page" id="top">
      <header className="jl-nav">
        <div className="jl-nav-inner">
          <a className="jl-brand-link" href="#top" aria-label="Joblystics home">
            <BrandLogo className="jl-brand" alt="Joblystics" loading="eager" fetchPriority="high" />
          </a>
          <button
            className="jl-menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-controls="jl-mobile-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span /><span /><span />
          </button>
          <div className={menuOpen ? 'jl-nav-menu open' : 'jl-nav-menu'} id="jl-mobile-navigation">
            <nav className="jl-nav-links" aria-label="Primary" onClick={() => setMenuOpen(false)}>
              <a className="active" href="#top">Home</a>
              <a href="#features">Features</a>
              <a href="#how">How It Works</a>
              <a href="#why">About</a>
              <a href="#faq">FAQ</a>
            </nav>
            <div className="jl-nav-actions">
              {loading && !user ? <span className="jl-auth-status">Checking session...</span> : user ? (
                <>
                  <Link className="jl-login" to="/dashboard">Dashboard</Link>
                  <button className="jl-button small" type="button" disabled={loading} onClick={handleLogout}>{loading ? 'Logging out...' : 'Log out'}</button>
                </>
              ) : (
                <>
                  <Link className="jl-login" to="/login">Login</Link>
                  <Link className="jl-button small" to="/register">Get Started</Link>
                </>
              )}
              {logoutError && <span className="jl-auth-error" role="alert">{logoutError}</span>}
            </div>
          </div>
        </div>
      </header>

      <section className="jl-hero">
        <div className="jl-hero-grid" />
        <div className="jl-hero-deco jl-hero-deco-left" data-parallax aria-hidden="true">
          <span>✓ React</span><span>✓ Node.js</span><span className="missing">✕ Docker · missing</span>
        </div>
        <div className="jl-hero-deco jl-hero-deco-right" data-parallax aria-hidden="true">
          <b>ATS SCORE</b><strong>86</strong><small>▲ +32</small>
        </div>
        <div className="jl-hero-code" data-parallax aria-hidden="true"><b>routes/orders.js</b><code>const order = req.body;<br /><em>await save(order);</em><br />res.json(order);</code><span>⚠ 2 issues</span></div>
        <div className="jl-container jl-hero-inner">
          <span className="jl-pill"><span className="jl-status-dot" />AI career intelligence</span>
          <h1>Your Career Potential,<br /><em>Powered by AI.<span className="jl-spark">✦</span></em></h1>
          <p className="jl-hero-copy">Analyze your resume, discover skill gaps, review your projects, and prepare for interviews with AI-powered career intelligence.</p>
          <div className="jl-hero-actions">
            <Link className="jl-button" to={user ? '/dashboard#new-assessment' : '/login'} state={!user ? { from: '/dashboard#new-assessment' } : undefined}>Analyze My Resume <span>→</span></Link>
            <a className="jl-button ghost" href="#features">Explore Features</a>
          </div>
          <div className="jl-hero-tabs" role="tablist">
            {['AI Resume Analysis', 'AI Project Analysis', 'AI Resume Builder'].map((label, index) => (
              <button key={label} type="button" role="tab" aria-selected={heroTab === index} className={heroTab === index ? 'active' : ''} onClick={() => setHeroTab(index)}>{label}</button>
            ))}
          </div>

          <div className="jl-preview">
            <div className="jl-preview-bar"><div><i /><i /><i /></div><span>{['amit_resume.pdf · Career report', 'user/shop-api · Project review', 'Resume builder · Live preview'][heroTab]}</span></div>
            {heroTab === 0 && (
              <div className="jl-preview-content jl-resume-preview">
                <div className="jl-score-ring"><strong>86</strong><span>Advanced</span></div>
                <div className="jl-preview-metrics">
                  <Progress label="Role alignment" value={82} />
                  <Progress label="Skill coverage" value={74} />
                  <Progress label="Technical knowledge" value={79} />
                  <Progress label="Practical ability" value={68} warm />
                </div>
                <div className="jl-preview-insights"><div><span>HIGH</span><b>Skill gap: Docker</b></div><p><strong>AI insight</strong> React and Node.js cover most core requirements.</p></div>
              </div>
            )}
            {heroTab === 1 && (
              <div className="jl-preview-content jl-project-preview">
                <div className="jl-code-preview"><b>routes/orders.js</b><code><span>const order = req.body;</span><em>await save(order);</em><span>res.json(order);</span></code></div>
                <div className="jl-preview-metrics"><div className="jl-project-quality"><strong>78</strong><span>/100</span><b>Code quality</b></div><Progress label="Architecture" value={84} /><Progress label="Security" value={52} warm /><Progress label="Testing" value={68} /></div>
              </div>
            )}
            {heroTab === 2 && (
              <div className="jl-preview-content jl-builder-preview">
                <div className="jl-builder-editor"><b>Editor</b><span>Professional summary</span><div /><span>Skills</span><div className="jl-tags"><i>React</i><i>Node.js</i></div></div>
                <div className="jl-paper-preview"><strong>Amit</strong><span>Full-Stack Developer</span><b>SUMMARY</b><div /><div /><b>EXPERIENCE</b><div /><div /></div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="jl-marquee" aria-label="Product highlights"><div>
        {['Resume vs job description', 'Career readiness score', 'Skill gap severity', 'Interview questions', 'GitHub repo review', 'Deployed site review', 'ATS-friendly resume', 'PDF export'].map((item) => <span key={item}>◆ {item}</span>)}
        {['Resume vs job description', 'Career readiness score', 'Skill gap severity', 'Interview questions', 'GitHub repo review', 'Deployed site review', 'ATS-friendly resume', 'PDF export'].map((item) => <span key={`repeat-${item}`} aria-hidden="true">◆ {item}</span>)}
      </div></div>

      <section className="jl-how" id="how">
        <div className="jl-container">
          <div className="jl-how-line" aria-hidden="true" />
          <div className="jl-section-heading"><span>How it works</span><h2>From resume to <em>game plan.</em></h2></div>
          <div className="jl-step-grid">
            {[['01', 'Upload your resume', 'Start with a PDF resume and your target role.'], ['02', 'Add the job description', 'Paste the role requirements you want to match.'], ['03', 'Review the AI analysis', 'See scores, gaps and project findings in context.'], ['04', 'Build and prepare', 'Improve your resume and practice for interviews.']].map(([n, title, copy]) => (
              <article className="jl-step" key={n}><div><span>{n}</span><i>↗</i></div><h3>{title}</h3><p>{copy}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="jl-feature" id="features">
        <div className="jl-container jl-feature-grid">
          <div className="jl-feature-copy"><span className="jl-feature-number">01</span><div className="jl-eyebrow">Feature 1 · AI Resume Analysis</div><h2>Know exactly how your resume <em>matches</em> the job.</h2><p>Compare your resume with any job description and get a clear, section-wise report.</p><ul><li>Resume vs job description matching</li><li>Career readiness score and level</li><li>Skill gap analysis with severity</li><li>Technical and behavioral questions with answers</li></ul><Link className="jl-button" to={user ? '/dashboard#new-assessment' : '/login'} state={!user ? { from: '/dashboard#new-assessment' } : undefined}>Analyze My Resume</Link></div>
          <div className="jl-feature-stage resume-stage">
            <div className="jl-stage-toolbar"><b>amit_resume.pdf</b><span role="status">{resumeScan === 100 ? 'Analysis complete' : resumeScan < 70 ? 'Scanning your resume...' : 'Comparing with job description...'}</span><strong>{Math.round(86 * resumeScan / 100)} <small>ATS</small></strong><button type="button" onClick={() => { setResumeScan(0); setActiveSkill('') }}>↻ Replay</button></div>
            <div className="jl-split-preview">            <div className="jl-resume-lines">{[['Full-stack developer building responsive web apps',''],['Skills · React, Node.js, MongoDB','skills'],['Project · Shop API with REST endpoints','rest'],['Real-time chat app using WebSockets',''],['Tools · Git, GitHub, VS Code','git'],['Education · B.Tech, Computer Science',''],['Docker · not found in resume','docker']].map(([line, key], index) => <div key={line} className={`${index < resumeScan / 15 ? 'scanned' : ''}${activeSkill && activeSkill !== key ? ' dimmed' : ''}${activeSkill === key ? ' highlighted' : ''}`} onMouseEnter={() => key && setActiveSkill(key)} onMouseLeave={() => setActiveSkill('')}><span>{line}</span><i style={{ width: '100%', transform: `scaleX(${Math.min(100, Math.max(0, resumeScan - index * 14)) / 100})` }} /></div>)}</div><div className="jl-match-cards">{[['React','Matched',92,'skills'],['Node.js','Matched',88,'skills'],['REST APIs','Matched',81,'rest'],['Git','Matched',85,'git'],['Docker','Missing · High',35,'docker']].map(([name, tag, value, key]) => <button type="button" key={name} className={activeSkill === key ? 'active' : ''} onMouseEnter={() => setActiveSkill(key)} onMouseLeave={() => setActiveSkill('')} onFocus={() => setActiveSkill(key)} onBlur={() => setActiveSkill('')}><span><b>{name}</b><small>{resumeScan === 100 ? tag : resumeScan < value ? 'Scanning' : tag}</small></span><i><em style={{ width: '100%', transform: `scaleX(${Math.min(value, resumeScan) / 100})` }} /></i></button>)}</div></div>
            <p className="jl-stage-caption">Hover or focus a skill to see where it appears in the resume. Sample data.</p>
          </div>
        </div>
      </section>

      <section className="jl-feature jl-feature-dark">
        <div className="jl-container jl-feature-grid reverse">
          <div className="jl-feature-stage project-stage">
            <div className="jl-code-window"><div className="jl-code-header"><div><span /><span /><span /><b>user/shop-api · routes/orders.js</b></div><strong role="status">{projectScan === 100 ? 'Review ready' : projectScan < 20 ? 'Cloning repository...' : projectScan < 55 ? 'Scanning line by line...' : projectScan < 80 ? 'Mapping architecture...' : 'Scoring quality...'}</strong><button type="button" onClick={() => { setProjectScan(0); setActiveMetric('') }}>↻ Replay</button></div><div className="jl-code-grid"><div className="jl-code-lines">{[['const express = require("express");',''],['const router = express.Router();',''],['',''],['router.post("/orders", async (req,res) => {','arch'],['  const order = req.body;','security'],['  await save(order);','quality'],['  res.status(201).json(order);','test'],['});','']].map(([line, metric], i) => <p key={i} className={`${projectScan > i * 13 ? 'scanned' : ''}${activeMetric && activeMetric !== metric ? ' dimmed' : ''}${activeMetric && activeMetric === metric ? ' highlighted' : ''}`}><small>{i + 1}</small><code>{line}</code>{metric === 'security' && projectScan > 40 && <em>⚠ unvalidated input</em>}{metric === 'quality' && projectScan > 55 && <em>no error handling</em>}</p>)}</div><div className="jl-radar"><b>QUALITY · {Math.round(78 * projectScan / 100)}</b><div className="jl-radar-ring"><span>Architecture</span><strong>{Math.round(78 * projectScan / 100)}</strong></div>{[['Architecture',84,'arch'],['Code quality',78,'quality'],['Security',52,'security'],['Testing',68,'test'],['Performance',70,'perf']].map(([label,score,key]) => <button type="button" key={key} className={activeMetric === key ? 'active' : ''} onMouseEnter={() => setActiveMetric(key)} onMouseLeave={() => setActiveMetric('')} onFocus={() => setActiveMetric(key)} onBlur={() => setActiveMetric('')}><Progress label={label} value={Math.round(score * projectScan / 100)} warm={key === 'security'} /></button>)}</div></div><div className="jl-architecture-flow">{['Client','Routes','Services','Data'].map((item, index) => <span key={item} className={projectScan > index * 25 ? 'visible' : ''}>{item}</span>)}</div></div>
            <p className="jl-stage-caption">Hover a metric to highlight related code. Sample project review.</p>
          </div>
          <div className="jl-feature-copy"><span className="jl-feature-number">02</span><div className="jl-eyebrow">Feature 2 · AI Project Analysis</div><h2>Your projects deserve more than a <em>GitHub link.</em></h2><p>Share a repository, and optionally a deployed URL, for a deeper review.</p><ul><li>GitHub repository analysis</li><li>Architecture, code quality, security, performance and testing</li><li>Optional deployed website UI/UX review</li><li>Prioritized improvement suggestions</li></ul><Link className="jl-button coral" to={user ? '/dashboard#project-analyzer' : '/login'} state={!user ? { from: '/dashboard#project-analyzer' } : undefined}>Analyze Project</Link></div>
        </div>
      </section>

      <section className="jl-feature jl-feature-white">
        <div className="jl-container jl-feature-grid">
          <div className="jl-feature-copy"><span className="jl-feature-number">03</span><div className="jl-eyebrow">Feature 3 · AI Resume Builder</div><h2>Turn your insights into a <em>better</em> resume.</h2><p>Generate a professional resume from your report, edit it live and export.</p><ul><li>AI-generated, ATS-friendly content</li><li>Editable sections with live preview</li><li>Professional templates</li><li>One-click PDF export</li></ul><Link className="jl-button" to={user ? '/dashboard#resume-studio' : '/login'} state={!user ? { from: '/dashboard#resume-studio' } : undefined}>Build My Resume</Link></div>
          <div className={`jl-feature-stage builder-stage template-${template}`}>
            <div className="jl-builder-editor-card"><header><b>Editor · Live sample</b><button type="button" onClick={() => { setBuilderProgress(0); setExportProgress(-1) }}>↻ Replay</button></header><span>Professional summary</span><div className="jl-editor-placeholder" /><span>Skills</span><div className="jl-tags"><i>React</i><i>Node.js</i></div><span>Experience</span><div className="jl-editor-placeholder" /><div className="jl-template-options" role="group" aria-label="Resume template">{['Clean','Modern','Compact'].map((name,index) => <button type="button" className={template === index ? 'active' : ''} aria-pressed={template === index} key={name} onClick={() => setTemplate(index)}>{name}</button>)}</div><button type="button" className="jl-export-button" onClick={startPdfDemo} disabled={exportProgress >= 0 && exportProgress < 100}><span style={{ width: `${Math.max(0, exportProgress)}%` }} /><b>{exportProgress < 0 ? 'Export PDF' : exportProgress < 100 ? `Exporting… ${exportProgress}%` : '✓ PDF ready · export again'}</b></button></div>
            <div className="jl-builder-paper"><div className="jl-builder-status">{builderProgress === 100 ? 'Resume ready' : 'Writing your resume…'} · {builderProgress}%</div><strong>{resumeName || 'Your Name'}</strong><span>{targetRole || 'Target role'}</span><b>SUMMARY</b><div style={{ width: '100%', transform: `scaleX(${Math.min(92,builderProgress * .92) / 100})` }} /><div style={{ width: '100%', transform: `scaleX(${Math.min(75,builderProgress * .75) / 100})` }} /><b>SKILLS</b><div className="jl-tags"><i>React</i><i>Node.js</i><i>MongoDB</i></div><b>EXPERIENCE</b><div style={{ width: '100%', transform: `scaleX(${Math.min(84,builderProgress * .84) / 100})` }} /><div style={{ width: '100%', transform: `scaleX(${Math.min(70,builderProgress * .7) / 100})` }} /><small>ATS ✓</small></div>
            <p className="jl-stage-caption">Choose a template, then try the sample PDF export. This does not create a real file.</p>
          </div>
        </div>
      </section>

      <section className="jl-difference">
        <div className="jl-container">
          <BeforeAfter />
          <div className="jl-journey-grid">
            <article className="jl-journey-chart">
              <header><h3>Your score journey</h3><span>ATS score · illustrative</span></header>
              <svg viewBox="0 0 640 220" role="img" aria-label="Illustrative ATS score increases from 54 to 86 across four milestones">
                {[35,66,97,128].map((y) => <line key={y} x1="44" y1={y} x2="620" y2={y} />)}
                <path className="jl-chart-area" d="M50 147 C 140 147, 140 110, 230 110 C 320 110, 330 75, 410 75 C 500 75, 510 47, 590 47 L590 200 L50 200 Z" />
                <path className="jl-chart-line" d="M50 147 C 140 147, 140 110, 230 110 C 320 110, 330 75, 410 75 C 500 75, 510 47, 590 47" />
                {[[50,147,54,'Resume'],[230,110,66,'Role match'],[410,75,78,'Gaps closed'],[590,47,86,'Interview ready']].map(([x,y,score,name], index) => <g key={name} className={journeyPoint === index ? 'active' : ''} onMouseEnter={() => setJourneyPoint(index)} onFocus={() => setJourneyPoint(index)} tabIndex="0" role="button" aria-label={`${name}: ATS ${score}`}><circle cx={x} cy={y} r={journeyPoint === index ? 7 : 5} /><text x={x} y={Number(y) - 13}>{score}</text></g>)}
              </svg>
              <div className="jl-journey-milestones">{[['Resume',54],['Role match',66],['Gaps closed',78],['Interview ready',86]].map(([name,score],index) => <button type="button" key={name} className={journeyPoint === index ? 'active' : ''} onMouseEnter={() => setJourneyPoint(index)} onFocus={() => setJourneyPoint(index)} onClick={() => setJourneyPoint(index)}><b>{name}</b><span>ATS {score}</span></button>)}</div>
            </article>
            <aside className="jl-journey-impact"><span className="jl-eyebrow">What changes</span><strong>+32</strong><p>points in this example: from a vague resume to a stronger role match, with gaps closed and answers practiced.</p></aside>
          </div>
          <div className="jl-difference-benefits">{[['01','Find gaps before recruiters do','See missing skills ranked by severity for the role you want.'],['02','Rewrite around the job','Turn vague duties into specific, keyword-matched bullets.'],['03','Fix projects before review','Catch security, testing and structure issues early.'],['04','Walk in prepared','Practice technical and behavioral questions that fit your gaps.']].map(([number,title,copy]) => <article key={number}><span>{number}</span><b>{title}</b><p>{copy}</p></article>)}</div>
        </div>
      </section>

      <section className="jl-interview">
        <div className="jl-container">
          <div className="jl-interview-heading"><div className="jl-eyebrow">Interview prep</div><h2>Practice the questions that fit <em>your gaps.</em></h2><p>Every report comes with technical and behavioral questions plus suggested answers.</p></div>
          <div className="jl-question-tabs">{['technical','behavioral'].map((tab) => <button key={tab} type="button" className={questionTab === tab ? 'active' : ''} onClick={() => { setAnswerLength(0); setQuestionTab(tab); setOpenQuestion(0) }}>{tab === 'technical' ? 'Technical' : 'Behavioral'}</button>)}</div>
          <div className="jl-question-layout"><div className="jl-question-list">{questions.map(([tag, question], index) => <button type="button" className={openQuestion === index ? 'active' : ''} key={question} aria-pressed={openQuestion === index} onClick={() => { setAnswerLength(0); setOpenQuestion(index) }}><small>{tag}</small><strong>{question}</strong></button>)}</div><div className="jl-answer-card" aria-live="polite"><div className="jl-eyebrow">{questions[openQuestion][0]}</div><h3>{questions[openQuestion][1]}</h3><p><b>Interviewer evaluates:</b> {questionTab === 'technical' ? 'Technical judgment, structure and trade-offs.' : 'Communication, ownership and impact.'}</p><div><b>Suggested answer · </b>{prefersReducedMotion ? currentAnswer : currentAnswer.slice(0, answerLength)}{!prefersReducedMotion && answerLength < currentAnswer.length && <span className="jl-caret" aria-hidden="true" />}</div></div></div>
        </div>
      </section>

      <section className="jl-readiness">
        <div className="jl-container"><div className="jl-section-heading"><span>Readiness levels</span><h2>See where you stand, and <em>what is next.</em></h2></div><div className="jl-readiness-grid">{[['Beginner','Build the basics',90],['Developing','Close key gaps',130],['Advanced','Polish and practice',170],['Job-ready','Apply with confidence',210]].map(([name,copy,height], index) => <article key={name} className={index === 2 ? 'active' : index === 3 ? 'outline' : ''} style={{ minHeight: `${height}px` }}>{index === 2 && <small>Example · 86</small>}<b>{name}</b><span>{copy}</span></article>)}</div></div>
      </section>

      <section className="jl-why" id="why"><div className="jl-container jl-why-grid"><div><div className="jl-eyebrow">Why Joblystics</div><h2>Why <em>Joblystics?</em></h2></div><div className="jl-why-list">{[['AI-Powered Insights','Clear findings, not generic advice.'],['Job-Specific Analysis','Every report is built around your target role.'],['Project-Level Evaluation','Repository and live app reviewed together.'],['Actionable Recommendations','Know what to study and fix next.']].map(([title,copy]) => <article key={title}><span>↗</span><div><h3>{title}</h3><p>{copy}</p></div></article>)}</div></div></section>

      <section className="jl-faq" id="faq"><div className="jl-container jl-faq-grid"><div><div className="jl-eyebrow">FAQ</div><h2>Quick <em>answers.</em></h2></div><div className="jl-faq-list">{faqs.map(([question, answer], index) => <article key={question}><button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}><span>{question}</span><span>{openFaq === index ? '−' : '+'}</span></button>{openFaq === index && <p>{answer}</p>}</article>)}</div></div></section>

      <section className="jl-workspace" id="try">
        <div className="jl-container">
          <div className="jl-section-heading">
            <span>Start here</span>
            <h2>Pick a tool and <em>get started.</em></h2>
            <p>Analyze a resume, review a project, or build a better resume from your insights.</p>
          </div>
          <div className="jl-workspace-tabs" role="tablist" aria-label="Choose a tool">
            {['Analyze Resume', 'Analyze Project', 'Build Resume'].map((label, index) => (
              <button type="button" role="tab" aria-selected={workspace === index} key={label} className={workspace === index ? 'active' : ''} onClick={() => { setWorkspace(index); setFormError('') }}>{label}</button>
            ))}
          </div>
          <div className="jl-workspace-panel">
            {workspace === 0 && (
              <div className="jl-workspace-grid">
                <form className="jl-workspace-form" onSubmit={handleResumeSubmit}>
                  <label htmlFor="jl-file">1 · Upload your resume
                    <span className="jl-file-drop">{fileName || 'Choose a PDF resume'}<small>PDF only · max 3 MB</small><input id="jl-file" name="resume" type="file" accept="application/pdf,.pdf" onChange={handleResumeFileChange} /></span>
                  </label>
                  <label htmlFor="jl-role">2 · Target role<input id="jl-role" name="targetRole" type="text" placeholder="e.g. Full-Stack Developer" /></label>
                  <label htmlFor="jl-jd">3 · Paste the job description<textarea id="jl-jd" name="jobDescription" rows="5" placeholder="Paste the responsibilities and requirements..." /></label>
                  {formError && workspace === 0 && <p className="jl-form-error" role="alert">{formError}</p>}
                  <button className="jl-button" type="submit">Continue to Resume Analysis →</button>
                </form>
                <div className="jl-workspace-result">
                  <div className="jl-eyebrow">Your report includes</div>
                  <div className="jl-result-score"><strong>86</strong><div><b>Career readiness score</b><span>Sample result · Advanced</span></div></div>
                  <ul><li>✓ Role alignment against the job</li><li>✓ Skill gaps with severity</li><li>✓ Technical and behavioral questions</li><li>✓ Suggested answers to practice</li></ul>
                </div>
              </div>
            )}
            {workspace === 1 && (
              <div className="jl-workspace-grid">
                <form className="jl-workspace-form" onSubmit={handleProjectSubmit}>
                  <label htmlFor="jl-repository">1 · GitHub repository URL<input id="jl-repository" name="repository" type="url" placeholder="https://github.com/user/shop-api" required /></label>
                  <label htmlFor="jl-deployed">2 · Deployed website URL <small>(optional)</small><input id="jl-deployed" name="deployed" type="url" placeholder="https://shop-api.example.com" /></label>
                  <fieldset className="jl-review-options"><legend>3 · What should we look at?</legend>
                    {['Architecture','Code quality','Security','Performance','Testing','UI/UX and accessibility'].map((option) => (
                      <label key={option}><input type="checkbox" checked={reviewScope.includes(option)} onChange={() => setReviewScope((selected) => selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option])} />{option}</label>
                    ))}
                  </fieldset>
                  {formError && workspace === 1 && <p className="jl-form-error" role="alert">{formError}</p>}
                  <button className="jl-button" type="submit">Continue to Project Analysis →</button>
                </form>
                <div className="jl-workspace-result">
                  <div className="jl-eyebrow">Sample review · shop-api</div>
                  <Progress label="Architecture" value={84} />
                  <Progress label="Security" value={52} warm />
                  <Progress label="Testing" value={68} />
                  <p><b>Top fix · </b>Add input validation on order routes.</p>
                  <small>Selected review areas: {reviewScope.length ? reviewScope.join(', ') : 'None selected'}</small>
                </div>
              </div>
            )}
            {workspace === 2 && (
              <div className="jl-workspace-grid">
                <div className="jl-workspace-form">
                  <label htmlFor="jl-name">1 · Your name<input id="jl-name" type="text" value={resumeName} onChange={(event) => setResumeName(event.target.value)} /></label>
                  <label htmlFor="jl-role-builder">2 · Target role<input id="jl-role-builder" type="text" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} /></label>
                  <div className="jl-template-options" role="group" aria-label="Choose a resume template">
                    {['Clean','Modern','Compact'].map((name, index) => <button type="button" className={template === index ? 'active' : ''} aria-pressed={template === index} key={name} onClick={() => setTemplate(index)}>{name}</button>)}
                  </div>
                  <label className="jl-insights-toggle"><input type="checkbox" defaultChecked />Use insights from my resume analysis</label>
                  <Link className="jl-button" to={user ? '/dashboard#resume-studio' : '/login'} state={!user ? { from: '/dashboard#resume-studio' } : undefined}>Continue to Resume Builder →</Link>
                </div>
                <div className={`jl-live-preview template-${template}`}>
                  <b>Live preview <small>ATS-friendly</small></b>
                  <div><strong>{resumeName || 'Your Name'}</strong><span>{targetRole || 'Target Role'}</span><h4>SUMMARY</h4><i /><i /><h4>SKILLS</h4><div className="jl-tags"><i>React</i><i>Node.js</i></div></div>
                  <small>Edit details above to update this preview.</small>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="jl-cta"><div className="jl-container"><div className="jl-cta-card"><h2>Stop <em>guessing.</em><br />Start preparing.</h2><p>Get a clearer picture of your skills, projects, and career readiness.</p><Link className="jl-button coral" to={user ? '/dashboard#new-assessment' : '/login'} state={!user ? { from: '/dashboard#new-assessment' } : undefined}>Start Your Analysis →</Link></div></div></section>

      <footer className="jl-footer">
        <div className="jl-container jl-footer-grid">
          <div className="jl-footer-brand"><a className="jl-brand-link" href="#top" aria-label="Joblystics home"><BrandLogo className="jl-brand" alt="Joblystics" /></a><p>AI-powered career intelligence. Analyze your resume, review your projects and build a better resume from your insights.</p><Link className="jl-button small" to="/register">Get Started</Link></div>
          <nav aria-label="Product"><b>PRODUCT</b><a href="#features">Resume Analysis</a><a href="#features">Project Analysis</a><a href="#features">Resume Builder</a><a href="#try">Try it now</a></nav>
          <nav aria-label="Resources"><b>RESOURCES</b><a href="#how">How It Works</a><a href="#why">Why Joblystics</a><a href="#faq">FAQ</a></nav>
          <nav aria-label="Account"><b>ACCOUNT</b>{user ? <Link to="/dashboard">Dashboard</Link> : <><Link to="/login">Login</Link><Link to="/register">Sign up</Link></>}</nav>
        </div>
        <div className="jl-container jl-footer-copy"><span>© 2026 Joblystics. All rights reserved.</span><span>Built for developers and job seekers.</span></div>
        <div className="jl-footer-watermark" aria-hidden="true">Joblystics</div>
      </footer>
    </main>
  )
}
