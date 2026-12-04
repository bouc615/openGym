import { supabase, winonelaApiBase } from './winonela-account.js'

async function request(path, { method = 'GET', body, signal } = {}) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (!session?.access_token) throw Object.assign(new Error('Sign in to continue.'), { status: 401 })
  const response = await fetch(`${winonelaApiBase}/api/app/v1/${path}`, {
    method,
    signal,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  let data = {}
  try { data = await response.json() } catch { /* report a stable API error below */ }
  if (!response.ok) {
    const error = new Error(data.error || 'Winonela service request failed.')
    error.status = response.status
    throw error
  }
  return data
}

const query = values => new URLSearchParams(Object.entries(values).filter(([, value]) => value != null)).toString()

export const winonelaApi = Object.freeze({
  profile: () => request('profile'),
  redeemOrder: order_number => request('redeem', { method: 'POST', body: { order_number } }),
  exercises: ({ limit = 100, after } = {}) => request(`exercises?${query({ limit, after })}`),
  courses: ({ limit = 100, after } = {}) => request(`courses?${query({ limit, after })}`),
  course: id => request(`courses/${encodeURIComponent(id)}`),
  coursePlayback: id => request(`courses/${encodeURIComponent(id)}/playback`),
  plans: () => request('plans'),
  createPlan: value => request('plans', { method: 'POST', body: value }),
  updatePlan: (id, value) => request(`plans/${encodeURIComponent(id)}`, { method: 'PATCH', body: value }),
  deletePlan: id => request(`plans/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  workouts: ({ limit = 100, before } = {}) => request(`workouts?${query({ limit, before })}`),
  createWorkout: value => request('workouts', { method: 'POST', body: value }),
  updateWorkout: (id, value) => request(`workouts/${encodeURIComponent(id)}`, { method: 'PATCH', body: value }),
  deleteWorkout: id => request(`workouts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  metrics: ({ limit = 100, before } = {}) => request(`metrics?${query({ limit, before })}`),
  saveMetric: value => request('metrics', { method: 'POST', body: value }),
  deleteMetric: date => request(`metrics/${encodeURIComponent(date)}`, { method: 'DELETE' }),
  tombstones: () => request('sync/tombstones'),
})
