import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import {
  ArrowLeft, ArrowUpRight, BarChart3, Bot, Maximize2, ChevronDown, CircleHelp,
  Copy, FileUp, Filter, LayoutDashboard, Menu, RefreshCw, Search, Settings,
  Upload, X,
} from 'lucide-react'
import { api } from './lib/api'
import CommandPalette from './components/CommandPalette'
import DonutChart from './components/DonutChart'
import OrbitRings from './components/OrbitRings'
import { DashboardSkeleton } from './components/Skeleton'
import SpotlightPanel from './components/SpotlightPanel'
import './App.css'

const navItems = [
  { label: 'Ringkasan', icon: LayoutDashboard },
  { label: 'Analisis', icon: BarChart3 },
  { label: 'Sumber data', icon: Upload },
  { label: 'Evaluasi model', icon: Filter },
  { label: 'Orbit AI', icon: Bot },
  { label: 'Pengaturan', icon: Settings },
  { label: 'Bantuan', icon: CircleHelp },
]

function CountUp({ value, decimals = 0 }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      const frame = requestAnimationFrame(() => setShown(value))
      return () => cancelAnimationFrame(frame)
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / 400, 1)
      setShown(value * (1 - Math.pow(1 - progress, 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown.toFixed(decimals)}</>
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value.toFixed(unitIndex ? 1 : 0)} ${units[unitIndex]}`
}

function ModelProgress({ modelInfo }) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (modelInfo?.status !== 'loading' || !modelInfo.progress_updated_at) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [modelInfo?.status, modelInfo?.progress_updated_at])
  if (!modelInfo || modelInfo.status !== 'loading') return null
  const downloading = modelInfo.phase === 'downloading'
  const progress = Number.isFinite(modelInfo.progress) ? modelInfo.progress : 0
  const idleSeconds = now && modelInfo.progress_updated_at
    ? Math.max(0, Math.floor(now / 1000 - modelInfo.progress_updated_at))
    : 0
  return (
    <div className="model-progress">
      <div className="model-progress-heading">
        <span>{modelInfo.stage || 'Menyiapkan model…'}</span>
        {downloading && <strong>{progress}%</strong>}
      </div>
      <div className="model-progress-track" role="progressbar" aria-label="Progres unduhan model" aria-valuemin="0" aria-valuemax="100" aria-valuenow={downloading ? progress : undefined}>
        <span className={downloading ? '' : 'indeterminate'} style={downloading ? { width: `${progress}%` } : undefined} />
      </div>
      <small>
        {downloading && idleSeconds >= 30
          ? `Unduhan belum bertambah selama ${idleSeconds} detik. Periksa koneksi internet.`
          : downloading && modelInfo.total_bytes
            ? `${formatBytes(modelInfo.downloaded_bytes)} dari ${formatBytes(modelInfo.total_bytes)}`
          : modelInfo.phase === 'loading'
            ? 'Unduhan selesai; model sedang disiapkan untuk inferensi.'
            : 'Progres unduhan akan muncul setelah pemeriksaan berkas selesai.'}
      </small>
    </div>
  )
}

function TrendChart({ data = [] }) {
  const [visible, setVisible] = useState({ positif: true, netral: true, negatif: true })
  const colors = { positif: 'var(--positive)', netral: 'var(--neutral)', negatif: 'var(--negative)' }
  const coordinates = (key) => data.map((item, index) => {
    const x = data.length <= 1 ? 250 : 18 + index * (468 / (data.length - 1))
    const y = 132 - (Number(item[key]) / 100) * 112
    return { x, y, item }
  })
  const path = (key) => coordinates(key).map(({ x, y }, index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ')
  return (
    <div className="chart-wrap" aria-label="Grafik tren sentimen tiga kelas">
      <svg viewBox="0 0 500 160" role="img">
        <defs>
          {Object.keys(colors).map((key) => <linearGradient key={key} id={`area-${key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors[key]} stopOpacity=".2" /><stop offset="100%" stopColor={colors[key]} stopOpacity="0" /></linearGradient>)}
        </defs>
        {[20, 48, 76, 104, 132].map(y => <line key={y} x1="0" x2="500" y1={y} y2={y} className="grid-line" />)}
        {Object.keys(colors).filter(key => visible[key]).map((key) => {
          const points = coordinates(key)
          const first = points[0]
          const last = points[points.length - 1]
          return <g key={key}>
            {points.length > 1 && <path d={`${path(key)} L${last.x},145 L${first.x},145 Z`} fill={`url(#area-${key})`} />}
            <motion.path d={path(key)} fill="none" stroke={colors[key]} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .4, ease: 'easeOut' }} />
            {points.map(({ x, y, item }) => <circle key={item.date} cx={x} cy={y} r="3" fill={colors[key]} className="trend-point"><title>{`${item.date}: ${item[key]}% (${item.count} ulasan)`}</title></circle>)}
          </g>
        })}
      </svg>
      <div className="chart-labels">{[data[0], data[Math.floor((data.length - 1) / 2)], data[data.length - 1]].filter(Boolean).map(item => <span key={item.date}>{new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(`${item.date}T12:00:00`))}</span>)}</div>
      <div className="chart-legend">{Object.keys(colors).map(key => <button key={key} className={visible[key] ? '' : 'muted'} onClick={() => setVisible(current => ({ ...current, [key]: !current[key] }))}><i style={{ background: colors[key] }} />{key}</button>)}</div>
    </div>
  )
}

function Landing({ onStart }) {
  const reduced = useReducedMotion()
  const [summary, setSummary] = useState(null)
  const [modelInfo, setModelInfo] = useState(null)
  const [apiState, setApiState] = useState('loading')
  const tiltX = useSpring(0, { stiffness: 120, damping: 18 })
  const tiltY = useSpring(0, { stiffness: 120, damping: 18 })
  const rotateX = useTransform(tiltY, [-1, 1], [4, -4])
  const rotateY = useTransform(tiltX, [-1, 1], [-5, 5])

  useEffect(() => {
    let active = true
    Promise.allSettled([api.summary(), api.model()]).then(([summaryResult, modelResult]) => {
      if (!active) return
      if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value)
      if (modelResult.status === 'fulfilled') setModelInfo(modelResult.value)
      setApiState(summaryResult.status === 'fulfilled' || modelResult.status === 'fulfilled' ? 'ready' : 'offline')
    })
    return () => { active = false }
  }, [])

  const positifPct = summary?.total ? Math.round(summary.counts.positif / summary.total * 100) : null
  const trend = summary?.trend || []
  const sparkPath = trend.length > 1
    ? trend.map((item, i) => `${i ? 'L' : 'M'}${(i / (trend.length - 1)) * 420},${100 - Number(item.positif || 0)}`).join(' ')
    : null
  const stagger = { hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : 0.07 } } }
  const rise = reduced
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.15 } } }
    : { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } }

  return (
    <main
      className="landing"
      onMouseMove={reduced ? undefined : (e) => {
        tiltX.set((e.clientX / window.innerWidth) * 2 - 1)
        tiltY.set((e.clientY / window.innerHeight) * 2 - 1)
      }}
    >
      <OrbitRings />
      <nav className="landing-nav">
        <div className="brand"><span className="brand-mark"><span /></span><strong>Orbit</strong></div>
        <div className="landing-nav-right">
          <span className={`live-chip ${modelInfo?.loaded ? 'is-live' : ''}`}><i />{apiState === 'loading' ? 'Menghubungkan API…' : modelInfo?.loaded ? 'IndoBERT aktif' : apiState === 'offline' ? 'Backend belum terhubung' : 'Model menyiapkan diri'}</span>
          <button className="nav-link" onClick={onStart}>Masuk dasbor <ArrowUpRight size={15} /></button>
        </div>
      </nav>
      <section className="hero-grid">
        <motion.div className="hero-copy" variants={stagger} initial="hidden" animate="show">
          <motion.div className="eyebrow" variants={rise}><span /> Analitik sentimen IndoBERT</motion.div>
          <motion.h1 variants={rise}>Ubah sinyal menjadi <em>keputusan.</em></motion.h1>
          <motion.p variants={rise}>Bedah sentimen pelanggan, temukan pola, dan dapatkan langkah berikutnya dalam satu ruang kerja yang jernih.</motion.p>
          <motion.div className="hero-actions" variants={rise}>
            <button className="primary-btn shine" onClick={onStart}>Mulai Analisis <ArrowUpRight size={17} /></button>
            <button className="text-btn" onClick={onStart}><CircleHelp size={16} /> Lihat cara kerja</button>
          </motion.div>
          <motion.div className="trust-row" variants={rise}><span className="stars">ORBIT</span><span>{summary?.total ? `${summary.total.toLocaleString('id-ID')} ulasan nyata sudah dianalisis.` : 'Analisis yang berangkat dari data, bukan asumsi.'}</span></motion.div>
        </motion.div>

        <motion.div
          className="hero-preview"
          style={reduced ? undefined : { rotateX, rotateY, transformPerspective: 1100 }}
          initial={{ opacity: 0, y: reduced ? 0 : 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="preview-bar"><div className="mini-brand">O</div><div className="preview-search"><Search size={12} /> Cari insight <kbd>Ctrl K</kbd></div><div className="preview-avatar">DA</div></div>
          <div className="preview-body">
            <aside><span className="preview-side active" /><span className="preview-side" /><span className="preview-side" /></aside>
            <div className="preview-content">
              <div className="preview-heading"><div><small>{apiState === 'offline' ? 'BACKEND BELUM TERHUBUNG' : 'DATA LANGSUNG DARI API'}</small><b>Ringkasan analitik</b></div><span>{modelInfo?.loaded ? modelInfo.name : 'IndoBERT'}⌄</span></div>
              <div className="preview-kpis">
                <div><small>PROPORSI POSITIF</small><strong>{positifPct === null ? '—' : <><CountUp value={positifPct} />%</>}</strong><em>{summary?.total ? `${summary.counts.positif} ulasan positif` : 'menunggu data'}</em></div>
                <div><small>ULASAN DIANALISIS</small><strong>{summary ? <CountUp value={summary.total} /> : '—'}</strong><em>{apiState === 'offline' ? 'jalankan backend untuk data nyata' : 'langsung dari sumber'}</em></div>
              </div>
              <div className="preview-chart">
                {sparkPath ? (
                  <svg viewBox="0 0 420 110" preserveAspectRatio="none" aria-label="Tren proporsi positif dari API">
                    <motion.path d={sparkPath} initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }} />
                  </svg>
                ) : (
                  <div className="preview-empty">{apiState === 'loading' ? 'Memuat tren dari API…' : apiState === 'offline' ? 'Tren akan hidup begitu backend menyala.' : 'Belum ada tren — sinkronkan ulasan pertama.'}</div>
                )}
              </div>
              {summary?.insight && <div className="preview-insight"><span>INSIGHT PRIORITAS</span><strong>{summary.insight.name}</strong><small>skor {summary.insight.priorityScore}</small></div>}
            </div>
          </div>
        </motion.div>
      </section>
    </main>
  )
}

function Dashboard({ onBack }) {
  const [palette, setPalette] = useState(false)
  const [chat, setChat] = useState(false)
  const [chatFull, setChatFull] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [today] = useState(() => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()))
  const [summary, setSummary] = useState(null)
  const [modelInfo, setModelInfo] = useState(null)
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modelError, setModelError] = useState('')
  const [activePage, setActivePage] = useState('Ringkasan')
  const [reviewItems, setReviewItems] = useState([])
  const [reviewTotal, setReviewTotal] = useState(0)
  const [searchText, setSearchText] = useState('')
  const [sentimentFilter, setSentimentFilter] = useState('')
  const [topicFilter, setTopicFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [mismatchOnly, setMismatchOnly] = useState(false)
  const [reviewOffset, setReviewOffset] = useState(0)
  const [testText, setTestText] = useState('')
  const [prediction, setPrediction] = useState(null)
  const [sync, setSync] = useState(null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [pageError, setPageError] = useState('')
  const [evaluation, setEvaluation] = useState(null)
  const [chatText, setChatText] = useState('')
  const [chatMessages, setChatMessages] = useState([])
  const [chatBusy, setChatBusy] = useState(false)
  const [chatOffline, setChatOffline] = useState(false)
  const [conversationId, setConversationId] = useState(null)
  const [appId, setAppId] = useState('com.spotify.music')
  const [syncCount, setSyncCount] = useState(100)
  const [syncSort, setSyncSort] = useState('newest')
  const [syncRating, setSyncRating] = useState('')
  const [settingsSaved, setSettingsSaved] = useState(false)
  const modelStatus = modelInfo?.status
  const chatBodyRef = useRef(null)
  useEffect(() => { chatBodyRef.current?.scrollTo({ top: chatBodyRef.current.scrollHeight, behavior: 'smooth' }) }, [chatMessages, chatBusy])

  useEffect(() => {
    Promise.all([api.summary(), api.model(), api.settings()])
      .then(([summaryData, modelData, settingsData]) => {
        setSummary(summaryData)
        setModelInfo(modelData)
        setSettings(settingsData)
        setModelError(modelData.status === 'error' ? (modelData.error || 'Model tidak dapat dimuat') : '')
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!modelStatus || modelStatus === 'loaded' || modelStatus === 'error') return undefined
    let active = true
    let timer
    const refresh = async () => {
      try {
        const nextModel = await api.model()
        if (!active) return
        setModelInfo(nextModel)
        setModelError(nextModel.status === 'error' ? (nextModel.error || 'Model tidak dapat dimuat') : '')
        if (nextModel.status !== 'loaded' && nextModel.status !== 'error') {
          timer = window.setTimeout(refresh, 2000)
        }
      } catch (err) {
        if (active) setModelError(err.message)
      }
    }
    timer = window.setTimeout(refresh, 2000)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [modelStatus])

  const loadReviews = async (query = searchText, filter = sentimentFilter, offset = 0) => {
    setPageError('')
    try {
      const params = new URLSearchParams({ q: query, sentiment_filter: filter, topic: topicFilter, date_from: dateFrom, date_to: dateTo, mismatch: String(mismatchOnly), limit: '50', offset: String(offset) })
      const result = await api.reviews(`?${params}`)
      setReviewItems(result.items)
      setReviewTotal(result.total)
      setReviewOffset(offset)
    } catch (err) {
      setPageError(err.message)
    }
  }

  useEffect(() => {
    if (activePage === 'Evaluasi model') api.evaluation().then(setEvaluation).catch(err => setPageError(err.message))
  }, [activePage])

  const startSync = async () => {
    if (!modelInfo?.loaded) {
      setPageError('Model IndoBERT belum siap. Tunggu sampai progres selesai sebelum menyinkronkan ulasan.')
      return
    }
    setSyncBusy(true)
    setPageError('')
    try {
      await api.syncPlayStore({ appId, count: Number(syncCount), lang: 'id', country: 'id', sort: syncSort, ratings: syncRating ? [Number(syncRating)] : null })
      const poll = async () => {
        const status = await api.syncStatus()
        setSync(status)
        if (status.status === 'running') window.setTimeout(poll, 1200)
        else {
          setSyncBusy(false)
          if (status.status === 'done') {
            const [nextSummary, nextModel] = await Promise.all([api.summary(), api.model()])
            setSummary(nextSummary)
            setModelInfo(nextModel)
          }
        }
      }
      poll()
    } catch (err) {
      setPageError(err.message)
      setSyncBusy(false)
    }
  }

  const uploadCsv = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    try {
      const response = await fetch('/api/upload/csv', { method: 'POST', body })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'Unggah gagal.')
      setSync({ status: 'done', stage: 'Unggah selesai', inserted: result.inserted, progress: 100 })
      setSummary(await api.summary())
    } catch (err) {
      setPageError(err.message)
    }
  }

  const runPrediction = async () => {
    setPageError('')
    try {
      setPrediction(await api.predict(testText))
    } catch (err) {
      setPageError(err.message)
    }
  }

  const saveSettings = async () => {
    try {
      const saved = await api.saveSettings({ ...settings, topics: (Array.isArray(settings?.topics) ? settings.topics : []).filter(topic => String(topic).trim()) })
      setSettings(saved)
      setSettingsSaved(true)
      window.setTimeout(() => setSettingsSaved(false), 1800)
    } catch (err) {
      setPageError(err.message)
    }
  }

  const exportReviews = async () => {
    setPageError('')
    try {
      const filters = { q: searchText, sentiment_filter: sentimentFilter, topic: topicFilter, date_from: dateFrom, date_to: dateTo, mismatch: String(mismatchOnly), limit: '200', offset: '0' }
      const params = new URLSearchParams(filters)
      const firstPage = await api.reviews(`?${params}`)
      const allReviews = [...firstPage.items]
      for (let offset = allReviews.length; offset < firstPage.total; offset += 200) {
        params.set('offset', String(offset))
        const nextPage = await api.reviews(`?${params}`)
        allReviews.push(...nextPage.items)
      }
      if (!allReviews.length) {
        setPageError('Belum ada ulasan yang dapat diekspor.')
        return
      }
      const content = [['Ulasan', 'Rating', 'Sentimen', 'Topik'], ...allReviews.map(item => [item.content, item.score, item.sentiment, item.topics.join('; ')])]
        .map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
      link.download = 'orbit-ulasan.csv'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 0)
    } catch (err) {
      setPageError(err.message)
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(v => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const copyText = async () => {
    await navigator.clipboard?.writeText(chatMessages.at(-1)?.content || '')
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const sendChat = async (question = chatText) => {
    const prompt = question.trim()
    if (!prompt || chatBusy) return
    setChatText('')
    setChatOffline(false)
    setChatMessages(current => [...current, { role: 'user', content: prompt }, { role: 'assistant', content: '' }])
    setChatBusy(true)
    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: prompt, conversation_id: conversationId }),
      })
      if (!response.ok || !response.body) throw new Error('Chat tidak dapat menjawab saat ini.')
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let answer = ''
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const event = JSON.parse(line.slice(6))
          if (event.text) {
            answer += event.text
            setChatMessages(current => current.map((item, index) => index === current.length - 1 ? { ...item, content: answer } : item))
          }
          if (event.conversation_id) setConversationId(event.conversation_id)
          if (event.offline) setChatOffline(true)
        }
      }
    } catch (err) {
      setChatMessages(current => current.map((item, index) => index === current.length - 1 ? { ...item, content: err.message } : item))
    } finally {
      setChatBusy(false)
    }
  }

  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <button className="collapse-btn" onClick={() => setCollapsed(v => !v)} aria-label="Ciutkan sidebar"><Menu size={18} /></button>
        <div className="brand side-brand"><span className="brand-mark"><span /></span><strong>Orbit</strong></div>
        <nav>
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={activePage === label ? 'active' : ''} onClick={() => { setActivePage(label); setPageError(''); if (label === 'Analisis') loadReviews() }}><Icon size={18} /><span>{label}</span>{activePage === label && <b />}</button>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="connection-status"><span><i className={sync?.status === 'done' ? 'online' : ''} />{sync?.status === 'done' ? 'Play Store tersinkron' : 'Play Store belum sinkron'}</span><span><i className={modelInfo?.loaded ? 'online' : 'offline'} />{modelInfo?.loaded ? 'IndoBERT aktif' : 'IndoBERT tidak aktif'}</span></div>
          <button onClick={() => setActivePage('Bantuan')}><CircleHelp size={18} /><span>Bantuan</span></button>
          <button onClick={() => setActivePage('Pengaturan')}><Settings size={18} /><span>Pengaturan</span></button>
          <button className="profile"><div>{String(settings?.displayName || 'Pengguna').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()}</div><span><strong>{String(settings?.displayName || 'Pengguna')}</strong><small>Workspace Pro</small></span></button>
        </div>
      </aside>

      <main className="dashboard">
        <header className="topbar">
          <button className="back-btn" onClick={onBack} aria-label="Kembali"><ArrowLeft size={17} /></button>
          <div className="page-title"><span>Workspace /</span><strong>{activePage}</strong></div>
          <div className="top-actions">
            <span className="model-badge">{modelInfo?.loaded ? `Model: ${modelInfo.name} · ${modelInfo.device}` : modelInfo?.phase === 'downloading' ? `Unduh IndoBERT ${modelInfo.progress ?? 0}%` : modelInfo?.status === 'loading' ? 'Menyiapkan IndoBERT…' : 'Model tidak aktif'}</span>
            <button className="icon-btn" onClick={() => setPalette(true)} aria-label="Buka pencarian"><Search size={17} /></button>
            {activePage === 'Sumber data' && <button className="upload-btn" onClick={() => document.getElementById('csv-upload')?.click()} disabled={!modelInfo?.loaded}><Upload size={16} /> Unggah data</button>}
          </div>
        </header>

        <div className="dashboard-scroll"><AnimatePresence mode="wait"><motion.div key={activePage} className="page-shell" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          {error && <div className="model-error"><strong>Koneksi bermasalah</strong><span>{error}</span></div>}
          {modelError && <div className="model-error"><strong>Model IndoBERT tidak tersedia</strong><span>{modelError}</span></div>}
            {pageError && <div className="model-error"><strong>Ada kendala</strong><span>{pageError}</span></div>}
            {activePage === 'Ringkasan' && <>
          <section className="welcome-row">
            <div><p>{today}</p><h1>{loading ? 'Memuat ringkasan data…' : summary?.total ? `${summary.counts.positif} positif dari ${summary.total} ulasan — temukan prioritas.` : 'Belum ada ulasan — mulai sinkronisasi.'}</h1></div>
            <button className="period-btn">14 hari terakhir <ChevronDown size={15} /></button>
          </section>
          </>}

          {activePage === 'Analisis' && <section className="data-page">
            <div className="page-heading"><div><p>ULASAN MASUK</p><h1>Analisis sentimen</h1><span>{reviewTotal} ulasan tersimpan</span></div><button className="secondary-btn" onClick={exportReviews}>Ekspor CSV</button></div>
            <div className="filter-row"><input value={searchText} onChange={event => setSearchText(event.target.value)} onKeyDown={event => event.key === 'Enter' && loadReviews()} placeholder="Cari kata dalam ulasan…" /><select value={sentimentFilter} onChange={event => setSentimentFilter(event.target.value)}><option value="">Semua sentimen</option><option value="positif">Positif</option><option value="netral">Netral</option><option value="negatif">Negatif</option></select><select value={topicFilter} onChange={event => setTopicFilter(event.target.value)}><option value="">Semua topik</option>{(summary?.topics || []).map(topic => <option key={topic.name} value={topic.name}>{topic.name}</option>)}</select><input aria-label="Tanggal mulai" type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} /><input aria-label="Tanggal akhir" type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} /><button className="secondary-btn" onClick={() => loadReviews()}><Search size={15} /> Terapkan</button></div>
            <label className="mismatch-filter"><input type="checkbox" checked={mismatchOnly} onChange={event => setMismatchOnly(event.target.checked)} /> Rating tidak selaras dengan teks</label>
            <article className="panel data-panel">
              {reviewItems.length ? <><div className="review-list">{reviewItems.map(item => <div className="review-row" key={item.id}><div><span className={`sentiment-pill ${item.sentiment}`}>{item.sentiment}</span><p>{item.content}</p><small>{item.topics.join(' · ') || 'Tanpa topik'}{item.at ? ` · ${new Intl.DateTimeFormat('id-ID').format(new Date(item.at))}` : ''}</small></div><span className="review-score">{item.score ? `${item.score}/5` : '—'}</span></div>)}</div><div className="pagination"><button className="secondary-btn" disabled={reviewOffset === 0} onClick={() => loadReviews(searchText, sentimentFilter, Math.max(0, reviewOffset - 50))}>Sebelumnya</button><span>{reviewOffset + 1}–{Math.min(reviewOffset + reviewItems.length, reviewTotal)} dari {reviewTotal}</span><button className="secondary-btn" disabled={reviewOffset + 50 >= reviewTotal} onClick={() => loadReviews(searchText, sentimentFilter, reviewOffset + 50)}>Berikutnya</button></div></> : <div className="page-empty"><Search size={24} /><strong>{pageError ? 'Ulasan gagal dimuat' : 'Belum ada ulasan untuk ditampilkan'}</strong><span>Sinkronkan Play Store atau unggah CSV untuk memulai.</span></div>}
            </article>
            <article className="panel test-panel"><div><p>UJI SENTIMEN</p><h2>Coba teks bebas</h2></div><textarea value={testText} onChange={event => setTestText(event.target.value)} placeholder="Tempel ulasan untuk menguji model IndoBERT…" /><button className="primary-btn" onClick={runPrediction} disabled={!testText.trim() || !modelInfo?.loaded}>Analisis teks <ArrowUpRight size={16} /></button>{prediction && <div className="prediction-result"><strong>Prediksi: {prediction.sentiment}</strong>{Object.entries(prediction.probabilities).map(([label, score]) => <span key={label}>{label}<b>{(score * 100).toFixed(1)}%</b></span>)}</div>}</article>
          </section>}

          {activePage === 'Sumber data' && <section className="data-page">
            <div className="page-heading"><div><p>SUMBER DATA</p><h1>Hubungkan ulasan</h1><span>Ambil data terbaru atau unggah berkas ulasan.</span></div></div>
            <article className="panel source-panel"><div className="source-icon"><RefreshCw size={20} /></div><div><h2>Google Play Store</h2><p>Masukkan ID aplikasi atau URL Play Store.</p><div className="source-fields"><input aria-label="ID atau URL aplikasi" value={appId} onChange={event => setAppId(event.target.value)} /><input aria-label="Jumlah ulasan" type="number" min="100" max="20000" step="100" value={syncCount} onChange={event => setSyncCount(event.target.value)} /><select aria-label="Urutan ulasan" value={syncSort} onChange={event => setSyncSort(event.target.value)}><option value="newest">Terbaru</option><option value="relevant">Paling relevan</option></select><select aria-label="Filter rating" value={syncRating} onChange={event => setSyncRating(event.target.value)}><option value="">Semua rating</option>{[1, 2, 3, 4, 5].map(rating => <option key={rating} value={rating}>{rating} bintang</option>)}</select></div><small>Pengambilan data memakai scraper tidak resmi dan hanya untuk keperluan riset.</small></div><button className="primary-btn" onClick={startSync} disabled={syncBusy || !appId.trim() || !modelInfo?.loaded}>{syncBusy ? 'Sedang menyinkronkan…' : modelInfo?.loaded ? 'Sinkronkan sekarang' : 'Menunggu model…'} <RefreshCw size={15} /></button></article>
            {!modelInfo?.loaded && <article className="panel model-progress-panel"><ModelProgress modelInfo={modelInfo} /></article>}
            {sync && <article className="panel progress-panel"><div><strong>{sync.stage}</strong><span>{sync.status === 'done' ? `${sync.inserted} ulasan baru` : `${sync.progress}%`}</span>{syncBusy && <button className="secondary-btn" onClick={() => api.cancelSync().catch(err => setPageError(err.message))}>Batalkan</button>}</div><div className="meter"><span style={{ width: `${sync.progress}%` }} /></div>{sync.error && <p>{sync.error}</p>}</article>}
            <article className="panel upload-panel"><FileUp size={22} /><div><h2>Unggah CSV / XLSX</h2><p>Kolom wajib: <code>content</code>. Opsional: <code>score</code>, <code>at</code>, <code>userName</code>, <code>label</code>.</p><label className={`secondary-btn ${!modelInfo?.loaded ? 'disabled' : ''}`}>Pilih berkas<input id="csv-upload" type="file" accept=".csv,.xlsx" onChange={uploadCsv} disabled={!modelInfo?.loaded} hidden /></label>{!modelInfo?.loaded && <small>Analisis membutuhkan model yang sudah siap.</small>}</div></article>
            <p className="source-footnote">Ulasan duplikat dilewati berdasarkan ID ulasan. Analisis dijalankan setelah data masuk. {summary?.total || 0} ulasan tersimpan saat ini.</p>
          </section>}

          {activePage === 'Evaluasi model' && <section className="data-page"><div className="page-heading"><div><p>KUALITAS MODEL</p><h1>Evaluasi model</h1><span>{evaluation?.message || 'Hasil dihitung dari data berlabel tersimpan.'}</span></div></div>{evaluation?.available ? evaluation.models.map(model => <article className="panel evaluation-panel" key={model.name}><div className="panel-head"><h2>{model.name}</h2><strong>Akurasi {(model.accuracy * 100).toFixed(1)}% · Macro-F1 {(model.macroF1 * 100).toFixed(1)}%</strong></div><div className="metric-table">{model.perClass.map(row => <div key={row.label}><b>{row.label}</b><span>Presisi {(row.precision * 100).toFixed(1)}%</span><span>Recall {(row.recall * 100).toFixed(1)}%</span><span>F1 {(row.f1 * 100).toFixed(1)}%</span></div>)}</div><h3>Matriks kebingungan</h3><div className="confusion-grid"><span />{model.labels.map(label => <b key={label}>{label}</b>)}{model.confusionMatrix.map((row, i) => <div className="confusion-row" key={model.labels[i]}><b>{model.labels[i]}</b>{row.map((value, j) => <span key={j}>{value}</span>)}</div>)}</div></article>) : <article className="panel page-empty"><BarChart3 size={24} /><strong>Belum ada data evaluasi</strong><span>{evaluation?.message || 'Unggah data dengan kolom label untuk menghitung metrik.'}</span></article>}</section>}

          {activePage === 'Pengaturan' && <section className="data-page"><div className="page-heading"><div><p>PREFERENSI WORKSPACE</p><h1>Pengaturan</h1></div></div><article className="panel settings-panel"><p>MODEL SENTIMEN AKTIF</p><h2>{String(modelInfo?.name || 'Belum tersedia')}</h2><span>{modelInfo?.loaded ? `${(Array.isArray(modelInfo.architectures) ? modelInfo.architectures : []).join(', ')} · ${modelInfo.device} · ${modelInfo.parameters?.toLocaleString('id-ID')} parameter` : modelInfo?.error || 'Status dan progres pemuatan model ditampilkan di bawah.'}</span><ModelProgress modelInfo={modelInfo} /></article><article className="panel settings-panel"><p>PROFIL & TAKSONOMI</p><label>Nama tampilan<input value={typeof settings?.displayName === 'string' ? settings.displayName : ''} onChange={event => setSettings(current => ({ ...current, displayName: event.target.value }))} /></label><label>Taksonomi keluhan (satu topik per baris; format opsional: Topik: kata kunci, kata kunci)<textarea value={(Array.isArray(settings?.topics) ? settings.topics : []).join('\n')} onChange={event => setSettings(current => ({ ...current, topics: event.target.value.split('\n') }))} /></label><label className="checkbox-setting"><input type="checkbox" checked={Boolean(settings?.autoSync)} onChange={event => setSettings(current => ({ ...current, autoSync: event.target.checked }))} /> Aktifkan sinkron otomatis</label><label>Sinkron otomatis tiap jam<input type="number" min="1" max="168" value={settings?.scheduleHours || 24} onChange={event => setSettings(current => ({ ...current, scheduleHours: event.target.value }))} /></label><button className="secondary-btn" onClick={saveSettings}>{settingsSaved ? 'Tersimpan' : 'Simpan pengaturan'}</button></article></section>}

          {activePage === 'Orbit AI' && <section className="ai-page">
            <div className="page-heading"><div><p>ASISTEN ANALISIS</p><h1>Orbit AI</h1></div></div>
            <div className="ai-page-panel">
              <div className="chat-body ai-page-body" ref={chatBodyRef}>
                {chatOffline && <div className="offline-banner">Mode offline · jawaban menggunakan ringkasan database.</div>}
                {!chatMessages.length && <div className="message ai">Halo, aku Orbit AI. Tanyakan apa pun tentang sentimen, topik keluhan, dan ulasan tersimpan — atau minta tabel, grafik, dan laporan PDF, langsung kubuatkan di sini.</div>}
                {chatMessages.map((message, index) => <div key={`page-${index}-${message.role}`} className={`message ${message.role === 'assistant' ? 'ai' : 'user-message'}`}>{message.role === 'assistant' && message.content ? renderChatText(message.content) : message.content || (chatBusy && index === chatMessages.length - 1 ? <span className="typing-dots" aria-label="Orbit AI sedang mengetik"><i /><i /><i /></span> : '')}</div>)}
                <div className="suggestions"><button onClick={() => sendChat('Apa ringkasan sentimen ulasan saat ini?')}>Ringkas sentimen</button><button onClick={() => sendChat('Tampilkan grafik sentimen dan topik keluhan dalam bentuk tabel')}>Grafik &amp; tabel</button><button onClick={() => sendChat('Buatkan laporan PDF lengkapnya')}>Laporan PDF</button><button onClick={() => window.open('/api/report', '_blank')}>Unduh Laporan</button></div>
              </div>
              <form className="chat-input ai-page-input" onSubmit={event => { event.preventDefault(); sendChat() }}><input value={chatText} onChange={event => setChatText(event.target.value)} placeholder="Tanyakan apa pun ke Orbit AI…" /><button disabled={chatBusy || !chatText.trim()} aria-label="Kirim pertanyaan"><ArrowUpRight size={16} /></button></form>
            </div>
          </section>}
          {activePage === 'Bantuan' && <section className="data-page"><div className="page-heading"><div><p>PANDUAN ORBIT</p><h1>Bantuan</h1></div></div><article className="panel settings-panel"><h2>Mulai dari data</h2><p>Sinkronkan ulasan Play Store atau unggah CSV. Setelah analisis selesai, ringkasan, topik, dan probabilitas sentimen akan dihitung dari ulasan tersimpan.</p><p>Gunakan <kbd>Ctrl</kbd> + <kbd>K</kbd> untuk membuka navigasi cepat. Model sentimen: IndoBERT 3 kelas.</p></article></section>}

          {activePage === 'Ringkasan' && (loading ? <DashboardSkeleton /> : <>
          <section className="bento-grid">
            <SpotlightPanel className="kpi-panel" delay={0}>
              <div className="panel-label">PROPORSI POSITIF <span className="positive">{summary?.total || 0} ULASAN</span></div>
              <div className="kpi-value"><CountUp value={summary?.total ? Math.round((summary.counts.positif / summary.total) * 100) : 0} /><small>/100</small></div>
              <div className="meter"><motion.span initial={{ width: 0 }} animate={{ width: `${summary?.total ? Math.round((summary.counts.positif / summary.total) * 100) : 0}%` }} transition={{ duration: 1 }} /></div>
              <p className="kpi-note">Ulasan dengan sentimen positif</p>
            </SpotlightPanel>

            <SpotlightPanel className="responses-panel" delay={.05} transition={{ delay: .07 }}>
              <div className="panel-label">RESPON DIANALISIS</div>
              <div className="kpi-value"><CountUp value={summary?.total || 0} /></div>
              <div className="donut-row"><DonutChart positif={summary?.total ? Math.round(summary.counts.positif / summary.total * 100) : 0} netral={summary?.total ? Math.round(summary.counts.netral / summary.total * 100) : 0} negatif={summary?.total ? Math.round(summary.counts.negatif / summary.total * 100) : 0} /><div className="legend"><p><i className="pos" /> Positif <strong>{summary?.total ? Math.round(summary.counts.positif / summary.total * 100) : 0}%</strong></p><p><i className="neu" /> Netral <strong>{summary?.total ? Math.round(summary.counts.netral / summary.total * 100) : 0}%</strong></p><p><i className="neg" /> Negatif <strong>{summary?.total ? Math.round(summary.counts.negatif / summary.total * 100) : 0}%</strong></p></div></div>
            </SpotlightPanel>

            <SpotlightPanel className="trend-panel" delay={.1} transition={{ delay: .14 }}>
              <div className="panel-head"><div><div className="panel-label">TREN SENTIMEN</div><strong><CountUp value={summary?.counts.positif || 0} /> <small>positif</small></strong></div><span className="positive">Data nyata</span></div>
              <TrendChart data={summary?.trend || []} />
            </SpotlightPanel>

            <SpotlightPanel className="topics-panel" delay={.15} transition={{ delay: .21 }}>
              <div className="panel-head"><div className="panel-label">TOPIK UTAMA</div><button>Terpopuler <ChevronDown size={13} /></button></div>
              {summary?.topics?.length ? (
                <div className="topic-bars">
                  {summary.topics.slice(0, 6).map((topic, topicIndex) => (
                    <div className="topic-row" key={topic.name}><span>{topic.name}<span className="topic-meter"><motion.i initial={{ width: 0 }} animate={{ width: `${summary.topics[0]?.count ? Math.max(6, topic.count / summary.topics[0].count * 100) : 0}%` }} transition={{ duration: 0.4, delay: topicIndex * 0.04, ease: 'easeOut' }} /></span></span><b>{topic.count}</b></div>
                  ))}
                </div>
              ) : <div className="empty-inline">Belum ada topik</div>}
            </SpotlightPanel>

            <SpotlightPanel className="insight-panel" delay={.2} transition={{ delay: .28 }}>
              <div className="panel-label">INSIGHT PRIORITAS</div>
              <div className="priority"><span>{summary?.insight ? `SKOR ${summary.insight.priorityScore}` : 'BELUM ADA DATA'}</span><strong>{summary?.insight?.name || 'Sinkronkan ulasan terlebih dahulu'}</strong></div>
              <p>{summary?.total ? `${summary.insight.count} ulasan • keparahan rata-rata ${summary.insight.averageSeverity}/5 • ${summary.total} ulasan dianalisis.` : 'Belum ada insight karena database masih kosong.'}</p>
              <button onClick={() => setChat(true)}>Tinjau rekomendasi <ArrowUpRight size={15} /></button>
            </SpotlightPanel>
          </section>
          </>)}
        </motion.div></AnimatePresence>
        </div>
      </main>

      <motion.button className="chat-trigger" onClick={() => setChat(v => !v)} whileHover={{ y: -3 }} aria-label="Buka Orbit AI"><Bot size={20} /><span>Orbit AI</span></motion.button>

      <AnimatePresence>
        {chat && (
          <motion.aside className={`chat-panel ${chatFull ? 'full' : ''}`} initial={{ opacity: 0, y: 20, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: .98 }}>
            <header><div className={`ai-avatar ${chatBusy ? 'thinking' : ''}`}><Bot size={17} /></div><div><strong>Orbit AI</strong><span><i /> {chatBusy ? 'Sedang berpikir' : 'Berbasis data tersimpan'}</span></div><button onClick={() => { setConversationId(null); setChatMessages([]) }} aria-label="Percakapan baru"><RefreshCw size={15} /></button><button onClick={() => setChatFull(v => !v)} aria-label="Layar penuh chat"><Maximize2 size={15} /></button><button onClick={() => setChat(false)} aria-label="Tutup chat"><X size={17} /></button></header>
            <div className="chat-body" ref={chatBodyRef}>
              {chatOffline && <div className="offline-banner">Mode offline · jawaban menggunakan ringkasan database.</div>}
              {!chatMessages.length && <div className="message ai">Tanyakan tentang sentimen, topik keluhan, atau ulasan yang tersimpan.</div>}
              {chatMessages.map((message, index) => <div key={`${index}-${message.role}`} className={`message ${message.role === 'assistant' ? 'ai' : 'user-message'}`}>{message.role === 'assistant' && message.content ? renderChatText(message.content) : message.content || (chatBusy && index === chatMessages.length - 1 ? <span className="typing-dots" aria-label="Orbit AI sedang mengetik"><i /><i /><i /></span> : '')}</div>)}
              {chatMessages.length > 0 && <button className="copy-answer" onClick={copyText}><Copy size={13} /> {copied ? 'Tersalin' : 'Salin jawaban'}</button>}
              <div className="suggestions"><button onClick={() => sendChat('Apa ringkasan sentimen ulasan saat ini?')}>Ringkas sentimen</button><button onClick={() => sendChat('Apa topik keluhan utama?')}>Topik keluhan utama</button><button onClick={() => sendChat('Tampilkan grafik sentimen dan topik keluhan dalam bentuk tabel')}>Grafik &amp; tabel</button><button onClick={() => window.open('/api/report', '_blank')}>Unduh Laporan</button></div>
            </div>
            <form className="chat-input" onSubmit={event => { event.preventDefault(); sendChat() }}><input value={chatText} onChange={event => setChatText(event.target.value)} placeholder="Tanyakan sesuatu…" /><button disabled={chatBusy || !chatText.trim()} aria-label="Kirim pertanyaan"><ArrowUpRight size={16} /></button></form>
          </motion.aside>
        )}
      </AnimatePresence>

      <nav className="bottom-nav">{navItems.slice(0, 3).map(({ label, icon: Icon }) => <button key={label} className={activePage === label ? 'active' : ''} onClick={() => { setActivePage(label); if (label === 'Analisis') loadReviews() }}><Icon size={18} /><span>{label}</span></button>)}</nav>
      <AnimatePresence><CommandPalette key={palette ? 'palette-open' : 'palette-closed'} open={palette} navItems={navItems} onClose={() => setPalette(false)} onAction={(action) => {
        setPalette(false)
        if (action === 'chat') setChat(true)
        else if (action === 'sinkron') { setActivePage('Sumber data'); startSync() }
        else if (action === 'export') exportReviews()
        else { setActivePage(action); if (action === 'Analisis') loadReviews() }
      }} /></AnimatePresence>
    </div>
  )
}

function renderInline(text, keyPrefix) {
  const parts = String(text ?? '').split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g)
  return parts.map((part, i) => {
    const img = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
    const link = !img && part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (link) return <a key={`${keyPrefix}-${i}`} href={link[2]} target="_blank" rel="noreferrer" className="chat-link">{link[1]}</a>
    if (img) return <img key={`${keyPrefix}-${i}`} src={img[2]} alt={img[1]} className="chat-img" />
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</em>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</code>
    return part
  })
}

function expandInlineTableLine(line) {
  // Gemini sometimes writes a whole markdown table on one line:
  // "teks: | A | B | | --- | --- | | 1 | 2 | Catatan..."
  // Rebuild it as normal table lines using the separator row's column count.
  if (!line.includes('|') || !/:?-{2,}:?/.test(line)) return [line]
  if (/^\|?[\s:|-]+\|?$/.test(line.trim())) return [line] // pure separator row
  const firstPipe = line.indexOf('|')
  const prefix = line.slice(0, firstPipe).trim()
  const segments = line.slice(firstPipe).split('|').slice(1).map((c) => c.trim())
  const isSep = (c) => /^:?-{2,}:?$/.test(c)
  const sepStart = segments.findIndex(isSep)
  if (sepStart < 0) return [line]
  let sepEnd = sepStart
  while (sepEnd < segments.length && isSep(segments[sepEnd])) sepEnd += 1
  const cols = sepEnd - sepStart
  if (cols < 2) return [line]
  const header = segments.slice(0, sepStart).filter(Boolean).slice(-cols)
  if (header.length !== cols) return [line]
  const body = segments.slice(sepEnd).filter(Boolean)
  const rows = []
  let i = 0
  while (i + cols <= body.length) { rows.push(body.slice(i, i + cols)); i += cols }
  const trailing = body.slice(i).join(' | ').trim()
  const out = []
  if (prefix) out.push(prefix)
  out.push(`| ${header.join(' | ')} |`)
  out.push(`| ${Array(cols).fill('---').join(' | ')} |`)
  rows.forEach((row) => out.push(`| ${row.join(' | ')} |`))
  if (trailing) out.push(trailing)
  return out
}

function renderChatText(content) {
  const lines = String(content ?? '').split('\n').flatMap(expandInlineTableLine)
  const blocks = []
  let list = null
  const flush = () => { if (list) { blocks.push(list); list = null } }
  lines.forEach((raw, i) => {
    const line = raw.trim()
    if (!line) { flush(); return }
    if (line.startsWith('|') && line.endsWith('|')) {
      const cells = line.slice(1, -1).split('|').map((c) => c.trim())
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) return
      if (!list || list.type !== 'table') { flush(); list = { type: 'table', rows: [] } }
      list.rows.push(cells); return
    }
    const heading = line.match(/^#{1,4}\s+(.*)/)
    const numbered = line.match(/^(\d+)[.)]\s+(.*)/)
    const bullet = line.match(/^[-*•]\s+(.*)/)
    if (heading) { flush(); blocks.push(<h4 key={i}>{renderInline(heading[1], i)}</h4>); return }
    if (numbered) {
      if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] } }
      list.items.push(<li key={i}>{renderInline(numbered[2], i)}</li>); return
    }
    if (bullet) {
      if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] } }
      list.items.push(<li key={i}>{renderInline(bullet[1], i)}</li>); return
    }
    flush(); blocks.push(<p key={i}>{renderInline(line, i)}</p>)
  })
  flush()
  return blocks.map((block, i) => {
    if (block && block.type === 'table') {
      const [head, ...rows] = block.rows
      return (
        <div key={`table-${i}`} className="chat-table-wrap"><table className="chat-table">
          <thead><tr>{head.map((c, j) => <th key={j}>{renderInline(c, `${i}-${j}`)}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{row.map((c, j) => <td key={j}>{renderInline(c, `${i}-${r}-${j}`)}</td>)}</tr>)}</tbody>
        </table></div>
      )
    }
    if (block && block.type && block.items) {
      return block.type === 'ol' ? <ol key={`list-${i}`}>{block.items}</ol> : <ul key={`list-${i}`}>{block.items}</ul>
    }
    return block
  })
}

function App() {
  const [started, setStarted] = useState(false)
  return (
    <AnimatePresence mode="wait">
      {started ? (
        <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Dashboard onBack={() => setStarted(false)} /></motion.div>
      ) : (
        <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Landing onStart={() => setStarted(true)} /></motion.div>
      )}
    </AnimatePresence>
  )
}

export default App
