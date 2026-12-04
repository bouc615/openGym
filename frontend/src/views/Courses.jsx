import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { winonelaApi } from '../lib/winonela-api.js'
import { t } from '../lib/i18n.js'
import { Button } from '../components/ui.jsx'

const idempotencyKey = () => globalThis.crypto?.randomUUID?.() || `course-${Date.now()}-${Math.random().toString(36).slice(2)}`
const minutes = seconds => Math.max(1, Math.round((Number(seconds) || 0) / 60))

export default function Courses() {
  const navigate = useNavigate()
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const [courses, setCourses] = useState([])
  const [selected, setSelected] = useState(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    winonelaApi.courses().then(result => { if (alive) setCourses(result.items || []) })
      .catch(cause => { if (alive) setError(cause.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const openCourse = async course => {
    setError(''); setVideoUrl('')
    try { setSelected(await winonelaApi.course(course.id)) }
    catch (cause) { setError(cause.message) }
  }

  const play = async () => {
    if (!selected?.can_play) return
    setBusy(true); setError('')
    try {
      const result = await winonelaApi.coursePlayback(selected.id)
      setVideoUrl(result.video_url)
    } catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }

  const markComplete = async () => {
    if (!selected || busy) return
    setBusy(true); setError('')
    try {
      const seconds = Math.max(60, Number(selected.duration_seconds) || 60)
      const occurredAt = new Date().toISOString()
      const saved = await winonelaApi.createWorkout({
        source: 'course', course_video_id: selected.id, title: selected.title,
        duration_seconds: seconds, occurred_at: occurredAt, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        details: { course_id: selected.id }, idempotency_key: idempotencyKey(),
      })
      const date = occurredAt.slice(0, 10)
      update(state => {
        const records = Array.isArray(state.workouts) ? state.workouts : []
        if (!records.some(record => record?.id === saved.id)) {
          state.workouts = [...records, {
            id: saved.idempotency_key, idempotency_key: saved.idempotency_key, d: date, start: Date.parse(saved.occurred_at) - seconds * 1000,
            end: Date.parse(saved.occurred_at), name: saved.title, r: saved.title,
            courseId: selected.id, course: true, entries: [], prs: [], routineIds: [], note: '', vol: 0,
          }]
        }
      })
      toast(t('Course marked complete.'))
      setVideoUrl('')
      setSelected(null)
    } catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }

  return <main className="narrow">
    <div className="hdr"><h1>{t('Reformer courses')}</h1><div className="sub">{t('Browse classes and mark a session complete when you finish.')}</div></div>
    {error && <div className="small" role="alert" style={{ color:'var(--red)', padding:'8px 0' }}>{error}</div>}
    {selected ? <section className="card" style={{ padding:16, marginBottom:16 }}>
      <button className="textbtn" onClick={() => { setSelected(null); setVideoUrl(''); setError('') }}>‹ {t('All courses')}</button>
      {selected.cover_url && <img src={selected.cover_url} alt="" style={{ display:'block', width:'100%', borderRadius:12, margin:'12px 0' }} />}
      <h2 style={{ margin:'12px 0 6px' }}>{selected.title}</h2>
      <div className="muted small">{minutes(selected.duration_seconds)} {t('min')} · {t(selected.difficulty || 'beginner')}</div>
      {selected.description && <p className="muted">{selected.description}</p>}
      {!selected.can_play ? <div className="card" style={{ padding:12, marginTop:12 }}>
        <div>{t('Link an Amazon order in Account settings to unlock course playback.')}</div>
        <Button variant="tinted" onClick={() => navigate('/settings/account')}>{t('Open Account settings')}</Button>
      </div> : <>
        {videoUrl ? <video src={videoUrl} controls playsInline preload="metadata" style={{ width:'100%', borderRadius:12, marginTop:12 }} />
          : <Button variant="primary" disabled={busy} onClick={play}>{busy ? t('Please wait…') : t('Play course')}</Button>}
        {videoUrl && <Button variant="primary" disabled={busy} onClick={markComplete}>{busy ? t('Please wait…') : t('Mark course complete')}</Button>}
      </>}
    </section> : loading ? <div className="muted">{t('Loading…')}</div> : courses.length ? <div style={{ display:'grid', gap:10 }}>
      {courses.map(course => <button key={course.id} className="card row" onClick={() => openCourse(course)} style={{ textAlign:'start', padding:12, gap:12 }}>
        {course.cover_url && <img src={course.cover_url} alt="" style={{ width:84, height:72, objectFit:'cover', borderRadius:8 }} />}
        <span className="grow"><strong>{course.title}</strong><span className="ss">{minutes(course.duration_seconds)} {t('min')} · {course.can_play ? t('Available') : t('Preview')}</span>
          {course.description && <span className="ss">{course.description}</span>}</span><span aria-hidden="true">›</span>
      </button>)}
    </div> : <div className="muted">{t('No Reformer courses are available yet.')}</div>}
  </main>
}
