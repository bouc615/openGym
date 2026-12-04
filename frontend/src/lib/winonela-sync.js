import { DEF, useStore } from '../store/useStore.js'
import { winonelaApi } from './winonela-api.js'
import { convertBodyWeight } from './units.js'
import { winonelaExerciseId } from './exercises.js'
import { t } from './i18n.js'

let runId = 0
let stopCurrent = null
const SCHEDULE_ID = '__winonela_schedule_v1__'
const SCHEDULE_FIELDS = ['week', 'dayPlan', 'queue', 'rotation', 'scheduleMode', 'programmes', 'programme']

const byId = rows => new Map((Array.isArray(rows) ? rows : []).filter(row => row?.id != null).map(row => [String(row.id), row]))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const secondsOf = workout => Math.max(1, Math.min(86_400, Math.round(((Number(workout?.end) || Number(workout?.start) || Date.now()) - (Number(workout?.start) || (Number(workout?.end) || Date.now()) - 60_000)) / 1000)))
const occurrenceOf = workout => {
  const end = Number(workout?.end) || Number(workout?.start) || Date.now()
  return new Date(end).toISOString()
}
const workoutPayload = workout => ({
  source: workout?.courseId ? 'course' : (workout?.routineIds?.length || workout?.r ? 'plan' : 'manual'),
  ...(workout?.courseId ? { course_video_id: Number(workout.courseId) } : {}),
  title: String(workout?.name || workout?.r || 'Workout').slice(0, 160),
  duration_seconds: secondsOf(workout),
  occurred_at: occurrenceOf(workout),
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  details: workout,
  idempotency_key: String(workout?.id || '').slice(0, 128),
})
const fromRemoteWorkout = row => {
  const original = row.details && typeof row.details === 'object' ? row.details : {}
  if (original.id && original.entries) return { ...original, id: row.idempotency_key }
  const at = Date.parse(row.occurred_at) || Date.now()
  return {
    id: row.idempotency_key, idempotency_key: row.idempotency_key, d: row.occurred_at.slice(0, 10), start: at - row.duration_seconds * 1000,
    end: at, name: row.title, r: row.title, entries: [], prs: [], routineIds: [], note: '', vol: 0,
    ...(row.course_video_id ? { course: true, courseId: row.course_video_id } : {}),
  }
}
const fromRemoteMetric = (row, unit) => ({
  d: row.recorded_on,
  w: row.weight_kg == null ? null : convertBodyWeight(Number(row.weight_kg), 'kg', unit),
  t: Date.parse(`${row.recorded_on}T12:00:00`),
})
const remapExerciseRows = rows => Array.isArray(rows) ? rows.map(row => row?.id == null ? row : { ...row, id: winonelaExerciseId(row.id) }) : rows
const remapRoutine = routine => routine && typeof routine === 'object' ? {
  ...routine,
  ...(Array.isArray(routine.ex) ? { ex: remapExerciseRows(routine.ex) } : {}),
} : routine
const remapWorkout = workout => workout && typeof workout === 'object' ? {
  ...workout,
  ...(Array.isArray(workout.entries) ? { entries: remapExerciseRows(workout.entries) } : {}),
  ...(Array.isArray(workout.prs) ? { prs: workout.prs.map(winonelaExerciseId) } : {}),
} : workout

async function fetchAllExercises() {
  const items = []
  let after
  do {
    const page = await winonelaApi.exercises({ limit: 100, after })
    items.push(...(page.items || []))
    after = page.next
  } while (after)
  return items
}
async function fetchAllWorkouts() {
  const items = []
  let before
  do {
    const page = await winonelaApi.workouts({ limit: 100, before })
    items.push(...(page.items || []))
    before = page.next
  } while (before)
  return items
}
async function fetchAllMetrics() {
  const items = []
  let before
  do {
    const page = await winonelaApi.metrics({ limit: 100, before })
    items.push(...(page.items || []))
    before = page.next
  } while (before)
  return items
}

async function pushPlan(plan, restoreDeleted = false) {
  const clientId = String(plan?.id || '')
  if (!clientId) return
  await winonelaApi.createPlan({ client_id: clientId, name: String(plan.name || plan.n || 'Plan').slice(0, 100), plan, ...(restoreDeleted ? { restore_deleted: true } : {}) })
}

export function stopWinonelaSync() {
  runId++
  stopCurrent?.()
  stopCurrent = null
}

function accountStateKey(userId) { return `winonela-account-state:${userId}` }
function saveAccountState(userId) {
  if (!userId) return
  try { localStorage.setItem(accountStateKey(userId), JSON.stringify(useStore.getState().S)) } catch { /* state remains in the normal local cache */ }
}
function hasLocalTraining(state) {
  const hasRows = ['routines', 'workouts', 'bodyweight', 'measurements', 'customEx'].some(key => Array.isArray(state?.[key]) && state[key].length > 0)
  const hasSchedule = SCHEDULE_FIELDS.some(key => {
    const value = state?.[key]
    if (Array.isArray(value)) return value.length > 0
    if (value && typeof value === 'object') return Object.keys(value).length > 0
    return value != null && value !== DEF[key]
  })
  return hasRows || hasSchedule || !!state?.active
}
function switchLocalAccount(userId) {
  try {
    const owner = localStorage.getItem('winonela-account-owner')
    if (owner && owner !== userId) {
      saveAccountState(owner)
      const raw = localStorage.getItem(accountStateKey(userId))
      const saved = raw ? JSON.parse(raw) : null
      useStore.getState().hydrateWinonelaState(saved && typeof saved === 'object' ? saved : { ...DEF }, userId)
    } else if (!owner && hasLocalTraining(useStore.getState().S)) {
      const adopt = window.confirm(t('Sync existing training data to this Winonela account?'))
      if (!adopt) {
        localStorage.setItem(`winonela-unassigned-state:${userId}`, JSON.stringify(useStore.getState().S))
        useStore.getState().hydrateWinonelaState({ ...DEF }, userId)
      }
    }
    localStorage.setItem('winonela-account-owner', userId)
    return true
  } catch { return false }
}

export async function startWinonelaSync(session) {
  stopWinonelaSync()
  const thisRun = runId
  if (!session?.user?.id) return
  if (!switchLocalAccount(session.user.id)) return
  let timer = null
  let busy = false
  let retry = false
  let initial = true
  let remotePlans = new Map()
  let remoteWorkouts = new Map()
  let remoteMetrics = new Map()
  let deleted = new Set()
  let unlocked = false

  const pull = async () => {
    initial = true
    const [profile, plans, workouts, metrics, exercises, tombstones] = await Promise.all([
      winonelaApi.profile(), winonelaApi.plans(), fetchAllWorkouts(),
      fetchAllMetrics(), fetchAllExercises(), winonelaApi.tombstones(),
    ])
    if (thisRun !== runId) return
    unlocked = !!profile.reformer_unlocked
    useStore.getState().setWinonelaExercises(exercises)
    deleted = new Set((tombstones.items || []).map(row => `${row.entity}:${row.entity_key}`))
    remotePlans = byId((plans.items || []).filter(row => !deleted.has(`plan:${row.client_id}`)).map(row => ({ ...row, id: row.client_id })))
    remoteWorkouts = new Map(workouts.filter(row => !deleted.has(`workout:${row.idempotency_key}`)).map(row => [row.idempotency_key, row]))
    remoteMetrics = new Map(metrics.filter(row => !deleted.has(`metric:${row.recorded_on}`)).map(row => [row.recorded_on, row]))

    const loaded = useStore.getState().S
    const current = {
      ...loaded,
      routines: (loaded.routines || []).filter(row => !deleted.has(`plan:${row?.id}`)).map(remapRoutine),
      workouts: (loaded.workouts || []).filter(row => !deleted.has(`workout:${row?.id}`)).map(remapWorkout),
      bodyweight: (loaded.bodyweight || []).filter(row => !deleted.has(`metric:${row?.d}`)),
      measurements: (loaded.measurements || []).filter(row => !deleted.has(`metric:${row?.d}`)),
      exWeights: Object.fromEntries(Object.entries(loaded.exWeights || {}).map(([id, value]) => [winonelaExerciseId(id), value])),
    }
    const localPlans = byId(current.routines)
    const mergedPlans = new Map(localPlans)
    for (const row of remotePlans.values()) if (row.client_id !== SCHEDULE_ID) {
      mergedPlans.set(String(row.id), row.plan && typeof row.plan === 'object' ? { ...row.plan, id: row.client_id } : { id: row.client_id, name: row.name })
    }
    const schedule = remotePlans.get(SCHEDULE_ID)?.plan
    const localWorkouts = byId(current.workouts)
    const mergedWorkouts = new Map(localWorkouts)
    for (const row of remoteWorkouts.values()) mergedWorkouts.set(row.idempotency_key, fromRemoteWorkout(row))
    const localMetrics = new Map((current.bodyweight || []).filter(row => row?.d).map(row => [row.d, row]))
    for (const row of remoteMetrics.values()) if (Number(row.weight_kg) > 0) localMetrics.set(row.recorded_on, fromRemoteMetric(row, current.unit === 'lb' ? 'lb' : 'kg'))
    const localMeasurements = new Map((current.measurements || []).filter(row => row?.d).map(row => [row.d, row]))
    for (const row of remoteMetrics.values()) if (row.metrics && typeof row.metrics === 'object' && Object.keys(row.metrics).length) {
      localMeasurements.set(row.recorded_on, { ...row.metrics, d: row.recorded_on, t: Date.parse(`${row.recorded_on}T12:00:00`) })
    }
    useStore.getState().hydrateWinonelaState({
      ...current,
      ...(schedule && typeof schedule === 'object' ? Object.fromEntries(SCHEDULE_FIELDS.filter(key => Object.hasOwn(schedule, key)).map(key => [key, schedule[key]])) : {}),
      routines: [...mergedPlans.values()],
      workouts: [...mergedWorkouts.values()].sort((a, b) => (a.start || 0) - (b.start || 0)),
      bodyweight: [...localMetrics.values()].sort((a, b) => a.d.localeCompare(b.d)),
      measurements: [...localMeasurements.values()].sort((a, b) => a.d.localeCompare(b.d)),
      equipProfiles: [{ id: 'winonela-reformer', name: 'Pilates Reformer', equipment: ['Pilates Reformer'] }],
      activeEquipId: 'winonela-reformer',
    }, session.user.id)
    initial = false
    await syncCurrent()
  }

  const syncCurrent = async () => {
    if (busy || thisRun !== runId) { retry = true; return }
    busy = true
    try {
      const state = useStore.getState().S
      const plans = byId(state.routines)
      const schedulePlan = Object.fromEntries(SCHEDULE_FIELDS.map(key => [key, state[key]]))
      plans.set(SCHEDULE_ID, { id: SCHEDULE_ID, name: 'Training schedule', ...schedulePlan })
      const workouts = byId(state.workouts)
      const metrics = new Map((state.bodyweight || []).filter(row => row?.d).map(row => [row.d, row]))
      const measurements = new Map((state.measurements || []).filter(row => row?.d).map(row => [row.d, row]))
      for (const [id, plan] of plans) if (!remotePlans.has(id) || !same(remotePlans.get(id).plan, plan)) {
        await pushPlan(plan, deleted.has(`plan:${id}`))
        deleted.delete(`plan:${id}`)
        remotePlans.set(id, { id, plan })
      }
      for (const id of [...remotePlans.keys()]) if (id !== SCHEDULE_ID && !plans.has(id)) {
        await winonelaApi.deletePlan(id)
        remotePlans.delete(id)
      }
      for (const [id, workout] of workouts) if (!remoteWorkouts.has(id) && !workout.serverRecord) {
        if (!unlocked) continue
        const saved = await winonelaApi.createWorkout({ ...workoutPayload(workout), ...(deleted.has(`workout:${id}`) ? { restore_deleted: true } : {}) })
        deleted.delete(`workout:${id}`)
        remoteWorkouts.set(id, saved)
      } else if (remoteWorkouts.has(id) && !workout.serverRecord) {
        const previous = remoteWorkouts.get(id)
        const localDetails = { ...workout }
        delete localDetails.serverRecord
        if (!same(previous.details, localDetails)) {
          await winonelaApi.updateWorkout(id, { ...workoutPayload(workout), ...(deleted.has(`workout:${id}`) ? { restore_deleted: true } : {}) })
          deleted.delete(`workout:${id}`)
          remoteWorkouts.set(id, { ...previous, details: localDetails })
        }
      }
      for (const id of [...remoteWorkouts.keys()]) if (!workouts.has(id)) {
        await winonelaApi.deleteWorkout(remoteWorkouts.get(id).idempotency_key)
        remoteWorkouts.delete(id)
      }
      const metricDays = new Map()
      for (const [date, metric] of metrics) metricDays.set(date, { weight: metric.w, measures: measurements.get(date) || {} })
      for (const [date, measure] of measurements) {
        const day = metricDays.get(date) || { weight: null, measures: {} }
        day.measures = measure
        metricDays.set(date, day)
      }
      for (const [date, metric] of metricDays) {
        const previous = remoteMetrics.get(date)
        const kg = Number(metric.weight) > 0 ? convertBodyWeight(Number(metric.weight), state.unit === 'lb' ? 'lb' : 'kg', 'kg') : null
        const measures = { ...metric.measures }
        delete measures.d; delete measures.t
        if (!previous || Math.abs(Number(previous.weight_kg || 0) - Number(kg || 0)) > 0.009 || !same(previous.metrics || {}, measures)) {
          await winonelaApi.saveMetric({ recorded_on: date, weight_kg: kg == null ? null : Math.round(kg * 100) / 100, metrics: measures, ...(deleted.has(`metric:${date}`) ? { restore_deleted: true } : {}) })
          deleted.delete(`metric:${date}`)
          remoteMetrics.set(date, { recorded_on: date, weight_kg: kg, metrics: measures })
        }
      }
      for (const date of [...remoteMetrics.keys()]) if (!metricDays.has(date)) {
        await winonelaApi.deleteMetric(date)
        remoteMetrics.delete(date)
      }
    } catch {
      // The local copy remains a retryable draft; another state change or online event retries it.
    } finally {
      busy = false
      if (retry) { retry = false; void syncCurrent() }
    }
  }

  try { await pull() } catch { initial = false }
  if (thisRun !== runId) return
  const unsubscribe = useStore.subscribe((next, previous) => {
    if (initial || next.S === previous.S) return
    const syncedFields = [
      'routines', 'workouts', 'bodyweight', 'measurements', 'week', 'dayPlan', 'queue',
      'rotation', 'scheduleMode', 'programmes', 'programme',
    ]
    if (syncedFields.some(key => next.S[key] !== previous.S[key])) {
      clearTimeout(timer)
      timer = setTimeout(() => { void syncCurrent() }, 900)
    }
  })
  const retryOnline = () => { void pull().catch(() => { initial = false }) }
  const retryEntitlement = () => { void pull().catch(() => {}) }
  window.addEventListener('online', retryOnline)
  window.addEventListener('winonela-entitlement-changed', retryEntitlement)
  stopCurrent = () => {
    clearTimeout(timer)
    unsubscribe()
    window.removeEventListener('online', retryOnline)
    window.removeEventListener('winonela-entitlement-changed', retryEntitlement)
    saveAccountState(session.user.id)
  }
}
