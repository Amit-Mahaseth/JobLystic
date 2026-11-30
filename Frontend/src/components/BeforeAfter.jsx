import { useCallback, useEffect, useRef, useState } from 'react'
import './BeforeAfter.css'

const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const SKILLS = ['React', 'Node.js', 'Git', 'Docker', 'REST APIs', 'CI/CD']

const DATA = {
  before: {
    pill: 'BEFORE',
    score: 54,
    label: 'Needs work',
    sub: 'Low match with target role',
    have: 3,
    file: 'resume_v1.pdf · needs review',
    lines: [
      { text: 'Worked on various web projects', tag: 'Vague. What did you build?' },
      { text: 'Responsible for backend development', tag: 'No tools or scope named' },
      { text: 'Familiar with databases and tools', tag: 'Which ones? Show proof.' },
    ],
    bars: [28, 35, 22],
    foot: '3 vague lines · 3 missing skills',
  },
  after: {
    pill: 'AFTER',
    score: 86,
    label: 'Advanced',
    sub: 'Strong match with target role',
    have: 6,
    file: 'resume_v2.pdf · ATS-friendly',
    lines: [
      { text: 'Built REST APIs for an order system with JWT auth', tag: 'AI rewrite' },
      { text: 'Containerized services with Docker and documented setup', tag: 'Gap closed' },
      { text: 'Added input validation and tests to harden routes', tag: 'AI rewrite' },
    ],
    bars: [88, 92, 80],
    foot: '3 AI rewrites · 1 gap closed',
  },
}

const BAR_LABELS = ['Action verbs', 'Measurable impact', 'Keywords']

function Ring({ value, variant }) {
  const circumference = 2 * Math.PI * 34
  return (
    <svg className="ba-ring" viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="34" className="ba-ring-bg" />
      <circle
        cx="40"
        cy="40"
        r="34"
        className={`ba-ring-fg ${variant}`}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - value / 100)}
        transform="rotate(-90 40 40)"
      />
      <text x="40" y="47" textAnchor="middle" className="ba-ring-num">{value}</text>
    </svg>
  )
}

function Sheet({ variant }) {
  const data = DATA[variant]
  return (
    <div className={`ba-sheet ba-${variant}`}>
      <div className="ba-col">
        <span className="ba-pill">{data.pill}</span>
        <div className="ba-score">
          <Ring value={data.score} variant={variant} />
          <div>
            <h4>{data.label}</h4>
            <p>{data.sub}</p>
          </div>
        </div>
        <h5 className="ba-eyebrow">Experience</h5>
        <ul className="ba-lines">
          {data.lines.map((line) => (
            <li key={line.text}>
              <span className="ba-text">{line.text}</span>
              <em>{variant === 'after' ? '✦ ' : ''}{line.tag}</em>
            </li>
          ))}
        </ul>
      </div>
      <div className="ba-col">
        <div className="ba-file">{data.file}</div>
        <h5 className="ba-eyebrow">Skill match · {data.have} of 6</h5>
        <div className="ba-chips">
          {SKILLS.map((skill, index) => (
            <span key={skill} className={index < data.have ? 'on' : 'off'}>{skill}</span>
          ))}
        </div>
        <h5 className="ba-eyebrow">Resume strength</h5>
        <div className="ba-bars">
          {data.bars.map((width, index) => (
            <div key={BAR_LABELS[index]}>
              <span>{BAR_LABELS[index]}</span>
              <div className="ba-track"><i style={{ width: `${width}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="ba-foot">{data.foot}</div>
        {variant === 'after' && <div className="ba-stamp">ATS READY ✓</div>}
      </div>
    </div>
  )
}

export default function BeforeAfter() {
  const [pos, setPos] = useState(50)
  const [touched, setTouched] = useState(false)
  const stage = useRef(null)
  const dragging = useRef(false)
  const raf = useRef(0)

  const move = useCallback((clientX) => {
    const rect = stage.current.getBoundingClientRect()
    setPos(Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100)))
  }, [])

  const stop = () => cancelAnimationFrame(raf.current)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const started = performance.now()
      const path = [50, 16, 84, 50]
      const segment = 1100
      const tick = (now) => {
        const elapsed = now - started
        const index = Math.min(Math.floor(elapsed / segment), path.length - 2)
        const progress = Math.min((elapsed - index * segment) / segment, 1)
        setPos(lerp(path[index], path[index + 1], ease(progress)))
        if (elapsed < segment * (path.length - 1)) raf.current = requestAnimationFrame(tick)
      }
      raf.current = requestAnimationFrame(tick)
    }, { threshold: 0.55 })
    observer.observe(stage.current)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [])

  const down = (event) => {
    stop()
    setTouched(true)
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    move(event.clientX)
  }

  const key = (event) => {
    const step = { ArrowLeft: -4, ArrowRight: 4 }[event.key]
    if (step) {
      event.preventDefault()
      stop()
      setTouched(true)
      setPos((value) => Math.min(96, Math.max(4, value + step)))
    }
    if (event.key === 'Home') setPos(4)
    if (event.key === 'End') setPos(96)
  }

  const gain = 1 - pos / 100
  const score = Math.round(lerp(54, 86, gain))
  const have = 3 + Math.round(3 * gain)
  const mood = gain < 0.34 ? 'Needs work' : gain < 0.75 ? 'Getting there' : 'Advanced'

  return (
    <section className="ba">
      <div className="ba-head">
        <span className="ba-kicker">Before / After</span>
        <h2>Same resume. <span>+{Math.round(32 * gain)} points</span> higher.</h2>
        <p>Drag the divider to see what Joblystics changes. Illustrative example.</p>
      </div>

      <div
        ref={stage}
        className="ba-stage"
        data-hot={gain > 0.6 ? '1' : '0'}
        onPointerDown={down}
        onPointerMove={(event) => dragging.current && move(event.clientX)}
        onPointerUp={() => { dragging.current = false }}
        onPointerCancel={() => { dragging.current = false }}
      >
        <div className="ba-layer" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}><Sheet variant="after" /></div>
        <div className="ba-layer" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}><Sheet variant="before" /></div>

        <div className="ba-line" style={{ left: `${pos}%` }}>
          <button
            className="ba-knob"
            type="button"
            role="slider"
            aria-label="Compare before and after"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(gain * 100)}
            onKeyDown={key}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
            </svg>
          </button>
          {!touched && <span className="ba-hint">Drag me</span>}
        </div>

        <div className="ba-hud" style={{ '--mix': `${gain * 100}%` }}>
          <b>{score}</b>
          <div>
            <strong>{mood}</strong>
            <span>ATS score · Skills {have}/6</span>
          </div>
        </div>
      </div>
    </section>
  )
}
