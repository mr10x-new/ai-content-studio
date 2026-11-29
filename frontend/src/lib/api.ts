/**
 * AI Content Studio — API client
 * All calls go to NEXT_PUBLIC_API_URL (FastAPI backend at localhost:8000 or Railway)
 */

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? `HTTP ${res.status}`)
  }
  return res.json()
}

// ─── Health ──────────────────────────────────────────────────────────────────

export interface ServiceHealth {
  status: 'healthy' | 'degraded' | 'unhealthy'
  services?: {
    ollama: boolean
    tts: boolean
    redis: boolean
    celery: boolean
    comfy?: boolean
    gpu?: boolean
  }
  ollama?: boolean
  tts?: boolean
  redis?: boolean
  celery?: boolean
  comfy?: boolean
  gpu?: boolean
  disk_total_gb?: number
  disk_free_gb?: number
}

export function getHealth(): Promise<ServiceHealth> {
  return request<ServiceHealth>('/health')
}

// ─── Channels ────────────────────────────────────────────────────────────────

export interface Channel {
  id: string
  name: string
  description: string
  language: string
  niche: string
  target_audience: string
  video_count: number
  total_views: number
  created_at: string
}

export interface CreateChannelPayload {
  name: string
  description?: string
  language?: string
  niche?: string
  target_audience?: string
}

export function getChannels(): Promise<Channel[]> {
  return request<Channel[]>('/api/channels/')
}

export function createChannel(data: CreateChannelPayload): Promise<Channel> {
  return request<Channel>('/api/channels/', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function deleteChannel(id: string): Promise<void> {
  return request<void>(`/api/channels/${id}`, { method: 'DELETE' })
}

// ─── Jobs ─────────────────────────────────────────────────────────────────────

export type JobStatus =
  | 'completed'
  | 'processing'
  | 'queued'
  | 'failed'
  | 'pending_approval'
  // backend pipeline statuses
  | 'pending'
  | 'researching'
  | 'scripting'
  | 'generating_audio'
  | 'generating_images'
  | 'assembling'
  | 'publishing'
  | 'review'
  | 'published'

export interface JobStep {
  name: string
  status: 'done' | 'active' | 'pending' | 'error'
}

export interface Job {
  id: string
  title: string
  channel_id: string
  channel_name: string
  status: JobStatus
  video_type?: 'long' | 'short' | 'teaser'
  progress: number
  current_step: string
  created_at: string
  duration?: string
  celery_task_id?: string
  steps: JobStep[]
  main_video_path?: string | null
  shorts_paths?: string[]
  teaser_path?: string | null
}

// ── Video stream URLs (played inline in the browser) ─────────────────────────
export function mainVideoUrl(jobId: string): string {
  return `${BASE}/api/jobs/${jobId}/video`
}
export function teaserVideoUrl(jobId: string): string {
  return `${BASE}/api/jobs/${jobId}/teaser`
}
export function shortVideoUrl(jobId: string, index: number): string {
  return `${BASE}/api/jobs/${jobId}/shorts/${index}`
}

export interface JobStats {
  total: number
  completed: number
  processing: number
  queued: number
  failed: number
  pending_approval: number
}

export interface CreateJobPayload {
  topic: string
  channel_id: string
  duration_minutes?: number
  video_type?: 'long' | 'short'
  generate_shorts?: boolean
  generate_teaser?: boolean
}

export function getJobs(status?: JobStatus): Promise<Job[]> {
  const qs = status ? `?status=${status}` : ''
  return request<Job[]>(`/api/jobs/${qs}`)
}

export function getJobStats(): Promise<JobStats> {
  return request<JobStats>('/api/jobs/stats')
}

export function createJob(data: CreateJobPayload): Promise<Job> {
  return request<Job>('/api/jobs/', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function cancelJob(id: string): Promise<void> {
  return request<void>(`/api/jobs/${id}/cancel`, { method: 'POST' })
}

export function retryJob(id: string): Promise<Job> {
  return request<Job>(`/api/jobs/${id}/retry`, { method: 'POST' })
}

// ─── YouTube ─────────────────────────────────────────────────────────────────

export interface PublishResult {
  youtube_url: string
  video_id: string
}

/** Manual-only publish — user must explicitly call this */
export function publishVideo(jobId: string): Promise<PublishResult> {
  return request<PublishResult>(`/api/youtube/publish/${jobId}`, {
    method: 'POST',
  })
}

export function getYouTubeAuthUrl(): Promise<{ auth_url: string }> {
  return request<{ auth_url: string }>('/api/youtube/auth/url')
}

export function getYouTubeStatus(): Promise<{ connected: boolean; email?: string }> {
  return request<{ connected: boolean; email?: string }>('/api/youtube/status')
}

// ─── Voice ───────────────────────────────────────────────────────────────────

/** Matches backend VoiceSampleResponse */
export interface VoiceSample {
  channel_id: number
  channel_name: string
  voice_sample_path: string | null
  has_voice_model: boolean
}

export async function uploadVoiceSample(
  file: File,
  channelId?: number,
): Promise<VoiceSample> {
  const form = new FormData()
  form.append('file', file)
  if (channelId !== undefined) form.append('channel_id', String(channelId))
  form.append('permission_confirmed', 'true') // gate: front-end enforces checkbox

  const res = await fetch(`${BASE}/api/voice/upload`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? `HTTP ${res.status}`)
  }
  return res.json()
}

export function getVoiceSamples(): Promise<VoiceSample[]> {
  return request<VoiceSample[]>('/api/voice/samples')
}

// ─── Settings ────────────────────────────────────────────────────────────────

export interface SystemSettings {
  ollama_url: string
  tts_url: string
  comfy_url: string
  default_model?: string
  max_concurrent_jobs: number
  storage_path?: string
  output_path: string
  gpu_acceleration: boolean
  auto_cleanup: boolean
  default_category?: string
  default_language?: string
  youtube_api_key?: string
  youtube_client_id?: string
  youtube_client_secret?: string
  notify_on_ready?: boolean
  webhook_url?: string
}

export function getSettings(): Promise<SystemSettings> {
  return request<SystemSettings>('/api/settings/')
}

export function saveSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
  return request<SystemSettings>('/api/settings/', {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

/** Alias for saveSettings — used by SettingsPage */
export const updateSettings = saveSettings
