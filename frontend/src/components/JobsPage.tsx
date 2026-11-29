'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Play, Square, RefreshCw, Clock, CheckCircle, XCircle, AlertCircle, ChevronDown, ChevronUp, Plus } from 'lucide-react'
import {
  getJobs,
  getJobStats,
  createJob,
  cancelJob,
  retryJob,
  publishVideo,
  getChannels,
  mainVideoUrl,
  teaserVideoUrl,
  shortVideoUrl,
  type Job,
  type JobStatus,
  type JobStats,
  type Channel,
} from '../lib/api'

type StatusEntry = { label: string; color: string; icon: React.ElementType }

const statusConfig: Record<string, StatusEntry> = {
  completed: { label: 'مكتمل', color: 'var(--success)', icon: CheckCircle },
  published: { label: 'منشور', color: 'var(--success)', icon: CheckCircle },
  processing: { label: 'جاري المعالجة', color: 'var(--accent)', icon: RefreshCw },
  queued: { label: 'في الانتظار', color: 'var(--text-muted)', icon: Clock },
  pending: { label: 'في الانتظار', color: 'var(--text-muted)', icon: Clock },
  researching: { label: 'جاري البحث', color: 'var(--accent)', icon: RefreshCw },
  scripting: { label: 'كتابة السكربت', color: 'var(--accent)', icon: RefreshCw },
  generating_audio: { label: 'توليد الصوت', color: 'var(--accent)', icon: RefreshCw },
  generating_images: { label: 'توليد الصور', color: 'var(--accent)', icon: RefreshCw },
  assembling: { label: 'تجميع الفيديو', color: 'var(--accent)', icon: RefreshCw },
  publishing: { label: 'جاري الرفع', color: 'var(--accent)', icon: RefreshCw },
  review: { label: 'بانتظار المراجعة', color: '#f59e0b', icon: AlertCircle },
  pending_approval: { label: 'بانتظار الموافقة', color: '#f59e0b', icon: AlertCircle },
  failed: { label: 'فشل', color: 'var(--error)', icon: XCircle },
}

// Any status not in the map still renders instead of crashing the page.
const fallbackStatus: StatusEntry = { label: 'قيد المعالجة', color: 'var(--text-muted)', icon: Clock }

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `منذ ${mins} دقيقة`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `منذ ${hours} ساعة`
  return `منذ ${Math.floor(hours / 24)} يوم`
}

function JobCard({
  job,
  onCancel,
  onRetry,
  onPublish,
}: {
  job: Job
  onCancel: (id: string) => Promise<void>
  onRetry: (id: string) => Promise<void>
  onPublish: (id: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState<string | null>(null)
  const config = statusConfig[job.status] ?? fallbackStatus
  const Icon = config.icon
  const isReview = job.status === 'review' || job.status === 'pending_approval'

  async function handle(fn: () => Promise<void>) {
    setBusy(true)
    try { await fn() } finally { setBusy(false) }
  }

  return (
    <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="mt-1 flex-shrink-0">
            <Icon
              size={20}
              color={config.color}
              style={{ animation: job.status === 'processing' ? 'spin-slow 2s linear infinite' : undefined }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="arabic font-semibold" style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                    {job.title}
                  </h3>
                  {job.video_type && (
                    <span
                      className="arabic text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{
                        background: job.video_type === 'short'
                          ? '#8b5cf620'
                          : job.video_type === 'teaser'
                          ? '#f59e0b20'
                          : 'var(--accent)20',
                        color: job.video_type === 'short'
                          ? '#8b5cf6'
                          : job.video_type === 'teaser'
                          ? '#f59e0b'
                          : 'var(--accent)',
                        border: `1px solid ${job.video_type === 'short' ? '#8b5cf640' : job.video_type === 'teaser' ? '#f59e0b40' : 'var(--accent)40'}`,
                      }}
                    >
                      {job.video_type === 'short' ? '📱 شورت' : job.video_type === 'teaser' ? '🎬 تيزر' : '🎥 طويل'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{job.channel_name}</span>
                  <span style={{ color: 'var(--border)' }}>·</span>
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{timeAgo(job.created_at)}</span>
                  {job.duration && (
                    <>
                      <span style={{ color: 'var(--border)' }}>·</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>⏱ {job.duration}</span>
                    </>
                  )}
                </div>
              </div>

              <span
                className="arabic text-xs px-3 py-1 rounded-full flex-shrink-0"
                style={{
                  background: `${config.color}20`,
                  color: config.color,
                  border: `1px solid ${config.color}40`,
                }}
              >
                {config.label}
              </span>
            </div>

            {job.status !== 'queued' && (
              <div className="mt-3">
                <div className="flex justify-between items-center mb-1">
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{job.current_step}</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{job.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${job.progress}%`,
                      background:
                        job.status === 'failed'
                          ? 'var(--error)'
                          : job.status === 'pending_approval'
                          ? '#f59e0b'
                          : 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Watch panel — play generated videos inline (review stage) */}
      {isReview && (
        <div className="px-5 pb-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <p className="arabic text-xs mt-3 mb-2" style={{ color: 'var(--text-muted)' }}>
            المقاطع الجاهزة — اضغط للمشاهدة داخل الموقع:
          </p>
          <div className="flex flex-wrap gap-2 mb-3">
            {[
              { label: '🎥 الفيديو الرئيسي', url: mainVideoUrl(job.id) },
              ...(job.shorts_paths ?? []).map((_, i) => ({
                label: `📱 شورت ${i + 1}`,
                url: shortVideoUrl(job.id, i + 1),
              })),
              ...(job.teaser_path ? [{ label: '🎬 التيزر', url: teaserVideoUrl(job.id) }] : []),
            ].map((clip) => (
              <button
                key={clip.url}
                onClick={() => setPlaying(playing === clip.url ? null : clip.url)}
                className="arabic text-xs px-3 py-1.5 rounded-lg transition-opacity"
                style={{
                  background: playing === clip.url ? 'var(--accent)' : 'var(--accent)20',
                  color: playing === clip.url ? '#fff' : 'var(--accent)',
                  border: '1px solid var(--accent)40',
                }}
              >
                {clip.label}
              </button>
            ))}
          </div>
          {playing && (
            <video
              key={playing}
              src={playing}
              controls
              autoPlay
              className="w-full rounded-lg"
              style={{ maxHeight: 440, background: '#000' }}
            />
          )}
        </div>
      )}

      {/* Expanded Steps */}
      {expanded && job.steps.length > 0 && (
        <div className="px-5 pb-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
            {job.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-1 flex-shrink-0">
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
                  style={{
                    background:
                      step.status === 'done'
                        ? 'var(--success)20'
                        : step.status === 'active'
                        ? 'var(--accent)20'
                        : step.status === 'error'
                        ? 'var(--error)20'
                        : 'var(--border)',
                    border: `1px solid ${
                      step.status === 'done'
                        ? 'var(--success)40'
                        : step.status === 'active'
                        ? 'var(--accent)40'
                        : step.status === 'error'
                        ? 'var(--error)40'
                        : 'transparent'
                    }`,
                  }}
                >
                  <span style={{ fontSize: '0.65rem' }}>
                    {step.status === 'done' ? '✓' : step.status === 'active' ? '⟳' : step.status === 'error' ? '✗' : '○'}
                  </span>
                  <span
                    className="arabic text-xs"
                    style={{
                      color:
                        step.status === 'done'
                          ? 'var(--success)'
                          : step.status === 'active'
                          ? 'var(--accent)'
                          : step.status === 'error'
                          ? 'var(--error)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {step.name}
                  </span>
                </div>
                {i < job.steps.length - 1 && (
                  <div style={{ width: '12px', height: '1px', background: 'var(--border)' }} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div
        className="px-5 py-3 flex items-center justify-between border-t"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
      >
        <div className="flex items-center gap-2">
          {job.status === 'failed' && (
            <button
              disabled={busy}
              onClick={() => handle(() => onRetry(job.id))}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic transition-opacity"
              style={{
                background: 'var(--accent)20',
                color: 'var(--accent)',
                opacity: busy ? 0.6 : 1,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={12} />
              إعادة المحاولة
            </button>
          )}

          {isReview && (
            /* ⚠️ Manual-only publish — user MUST click this explicitly; never called automatically */
            <button
              disabled={busy}
              onClick={() => handle(() => onPublish(job.id))}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic transition-opacity"
              style={{
                background: 'var(--success)20',
                color: 'var(--success)',
                border: '1px solid var(--success)40',
                opacity: busy ? 0.6 : 1,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              <Play size={12} />
              موافقة ونشر
            </button>
          )}

          {(job.status === 'queued' || job.status === 'processing') && (
            <button
              disabled={busy}
              onClick={() => handle(() => onCancel(job.id))}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic transition-opacity"
              style={{
                background: 'var(--error)20',
                color: 'var(--error)',
                opacity: busy ? 0.6 : 1,
                cursor: busy ? 'not-allowed' : 'pointer',
              }}
            >
              <Square size={12} />
              إلغاء
            </button>
          )}
        </div>

        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="arabic">{expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
    </div>
  )
}

// ─── New Job Modal ────────────────────────────────────────────────────────────

const DURATION_OPTIONS = [
  { label: '8-10 دقائق', minutes: 9 },
  { label: '10-12 دقائق', minutes: 11 },
  { label: '12-15 دقائق', minutes: 13 },
]

function NewJobModal({
  channels,
  onClose,
  onCreated,
}: {
  channels: Channel[]
  onClose: () => void
  onCreated: (job: Job) => void
}) {
  const [topic, setTopic] = useState('')
  const [channelId, setChannelId] = useState(channels[0]?.id ?? '')
  const [durationIdx, setDurationIdx] = useState(0)
  const [videoType, setVideoType] = useState<'long' | 'short'>('long')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!topic.trim() || !channelId) return
    setSubmitting(true)
    setError(null)
    try {
      const job = await createJob(
        videoType === 'short'
          ? {
              topic: topic.trim(),
              channel_id: channelId,
              video_type: 'short',
              generate_shorts: true,
              generate_teaser: false,
              duration_minutes: 1,
            }
          : {
              topic: topic.trim(),
              channel_id: channelId,
              duration_minutes: DURATION_OPTIONS[durationIdx].minutes,
            },
      )
      onCreated(job)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إنشاء المهمة')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        className="glass rounded-2xl p-6 w-full max-w-md mx-4"
        style={{ border: '1px solid var(--border)' }}
      >
        <h2 className="arabic font-bold mb-4" style={{ color: 'var(--text-primary)', fontSize: '1.1rem' }}>
          إنشاء فيديو جديد
        </h2>

        {error && (
          <div
            className="arabic text-sm px-4 py-2 rounded-lg mb-4"
            style={{ background: 'var(--error)20', color: 'var(--error)', border: '1px solid var(--error)40' }}
          >
            {error}
          </div>
        )}

        <div className="flex flex-col gap-4">
          {/* Video type toggle */}
          <div>
            <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              نوع الفيديو
            </label>
            <div className="flex gap-2">
              {(['long', 'short'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setVideoType(t)}
                  className="flex-1 py-2.5 rounded-xl arabic text-sm transition-all"
                  style={{
                    background: videoType === t ? (t === 'short' ? '#8b5cf6' : 'var(--accent)') : 'var(--bg-secondary)',
                    color: videoType === t ? 'white' : 'var(--text-secondary)',
                    border: `1px solid ${videoType === t ? 'transparent' : 'var(--border)'}`,
                    fontWeight: videoType === t ? '600' : '400',
                  }}
                >
                  {t === 'long' ? '🎥 فيديو طويل' : '📱 شورت فقط'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              الموضوع أو الكلمة المفتاحية
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="مثال: مستقبل الذكاء الاصطناعي"
              required
              className="w-full px-4 py-2.5 rounded-xl arabic"
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: '0.875rem',
              }}
            />
          </div>

          <div>
            <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              القناة المستهدفة
            </label>
            {channels.length === 0 ? (
              <p className="arabic text-sm" style={{ color: 'var(--text-muted)' }}>
                لا توجد قنوات — أنشئ قناة أولاً
              </p>
            ) : (
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl arabic"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  fontSize: '0.875rem',
                }}
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {videoType === 'long' && (
            <div>
              <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                مدة الفيديو المستهدفة
              </label>
              <div className="flex gap-2">
                {DURATION_OPTIONS.map((d, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setDurationIdx(i)}
                    className="flex-1 py-2 rounded-xl text-xs arabic transition-all"
                    style={{
                      background: durationIdx === i ? 'var(--accent)' : 'var(--bg-secondary)',
                      color: durationIdx === i ? 'white' : 'var(--text-secondary)',
                      border: `1px solid ${durationIdx === i ? 'transparent' : 'var(--border)'}`,
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl arabic text-sm"
              style={{ background: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting || channels.length === 0}
              className="flex-1 py-2.5 rounded-xl arabic text-sm font-medium transition-opacity"
              style={{
                background: 'var(--accent)',
                color: 'white',
                opacity: submitting || channels.length === 0 ? 0.6 : 1,
                cursor: submitting || channels.length === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              {submitting ? 'جاري الإنشاء...' : 'بدء الإنتاج'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type FilterKey = 'all' | JobStatus | 'shorts'

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [stats, setStats] = useState<JobStats | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterKey>('all')
  const [showNew, setShowNew] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Load jobs + stats ──────────────────────────────────────────────────────
  const loadJobs = useCallback(async (silent = false) => {
    try {
      if (!silent) setError(null)
      const [jobsData, statsData] = await Promise.all([getJobs(), getJobStats()])
      setJobs(jobsData)
      setStats(statsData)
    } catch (err: unknown) {
      if (!silent) setError(err instanceof Error ? err.message : 'فشل تحميل المهام')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  // Load channels once (for new-job modal)
  useEffect(() => {
    getChannels().then(setChannels).catch(() => {})
  }, [])

  // Initial load
  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  // Smart polling: fast (4s) when active jobs exist, slow (15s) otherwise
  useEffect(() => {
    function startPoll() {
      const hasActive = jobs.some((j) => j.status === 'processing' || j.status === 'queued')
      const interval = hasActive ? 4000 : 15000

      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = setInterval(() => loadJobs(true), interval)
    }

    startPoll()
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [jobs, loadJobs])

  // ── Actions ────────────────────────────────────────────────────────────────
  async function handleCancel(id: string) {
    if (!confirm('هل تريد إلغاء هذه المهمة؟')) return
    await cancelJob(id)
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: 'failed' as JobStatus } : j)))
    loadJobs(true)
  }

  async function handleRetry(id: string) {
    const updated = await retryJob(id)
    setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)))
  }

  /** Manual-only publish — only called when user explicitly clicks "موافقة ونشر" */
  async function handlePublish(id: string) {
    if (!confirm('هل تريد نشر هذا الفيديو على يوتيوب؟ سيتم رفعه كـ "خاص" أولاً.')) return
    try {
      await publishVideo(id)
      setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: 'completed' as JobStatus } : j)))
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'فشل النشر')
    }
  }

  function handleJobCreated(job: Job) {
    setJobs((prev) => [job, ...prev])
    setShowNew(false)
    loadJobs(true)
  }

  // ── Filter tabs ────────────────────────────────────────────────────────────
  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'الكل' },
    { key: 'shorts', label: 'شورت' },
    { key: 'processing', label: 'جاري' },
    { key: 'pending_approval', label: 'بانتظار الموافقة' },
    { key: 'queued', label: 'في الانتظار' },
    { key: 'completed', label: 'مكتملة' },
    { key: 'failed', label: 'فاشلة' },
  ]

  function countFor(key: FilterKey) {
    return key === 'all'
      ? jobs.length
      : key === 'shorts'
      ? jobs.filter((j) => j.video_type === 'short').length
      : jobs.filter((j) => j.status === key).length
  }

  const filtered =
    filter === 'all'
      ? jobs
      : filter === 'shorts'
      ? jobs.filter((j) => j.video_type === 'short')
      : jobs.filter((j) => j.status === filter)

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-64" dir="rtl">
        <div className="text-center">
          <div
            className="w-10 h-10 rounded-full border-2 mx-auto mb-3"
            style={{
              borderColor: 'var(--accent)',
              borderTopColor: 'transparent',
              animation: 'spin-slow 0.8s linear infinite',
            }}
          />
          <p className="arabic text-sm" style={{ color: 'var(--text-muted)' }}>
            جاري تحميل المهام...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 arabic" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 700 }}>
            إدارة المهام
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '4px' }}>
            تتبع حالة إنتاج الفيديوهات في الوقت الفعلي
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm"
          style={{ background: 'var(--accent)', color: 'white' }}
        >
          <Plus size={16} />
          فيديو جديد
        </button>
      </div>

      {/* Error */}
      {error && (
        <div
          className="arabic text-sm px-4 py-3 rounded-xl mb-5 flex items-center justify-between"
          style={{ background: 'var(--error)20', color: 'var(--error)', border: '1px solid var(--error)40' }}
        >
          <span>{error}</span>
          <button onClick={() => loadJobs()} className="text-xs underline ml-3">
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 mb-6 sm:grid-cols-4">
        {[
          { label: 'إجمالي المهام', value: stats?.total ?? jobs.length, color: 'var(--accent)' },
          { label: 'جاري المعالجة', value: stats?.processing ?? jobs.filter((j) => j.status === 'processing').length, color: 'var(--accent)' },
          { label: 'بانتظار الموافقة', value: stats?.pending_approval ?? jobs.filter((j) => j.status === 'pending_approval').length, color: '#f59e0b' },
          { label: 'مكتملة', value: stats?.completed ?? jobs.filter((j) => j.status === 'completed').length, color: 'var(--success)' },
        ].map((s, i) => (
          <div key={i} className="glass rounded-xl p-4" style={{ border: '1px solid var(--border)' }}>
            <div style={{ color: s.color, fontSize: '1.5rem', fontWeight: 700 }}>{s.value}</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {filters.map((f) => {
          const count = countFor(f.key)
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-all"
              style={{
                background: filter === f.key ? 'var(--accent)' : 'var(--bg-card)',
                color: filter === f.key ? 'white' : 'var(--text-secondary)',
                border: `1px solid ${filter === f.key ? 'transparent' : 'var(--border)'}`,
              }}
            >
              {f.label}
              <span
                className="px-1.5 py-0.5 rounded-full"
                style={{
                  background: filter === f.key ? 'rgba(255,255,255,0.2)' : 'var(--border)',
                  fontSize: '0.65rem',
                }}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Job List */}
      <div className="flex flex-col gap-4">
        {filtered.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            onCancel={handleCancel}
            onRetry={handleRetry}
            onPublish={handlePublish}
          />
        ))}
        {filtered.length === 0 && !loading && (
          <div className="text-center py-16" style={{ color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📭</div>
            <p className="arabic">لا توجد مهام بهذا التصنيف</p>
            {filter === 'all' && (
              <button
                onClick={() => setShowNew(true)}
                className="mt-4 px-6 py-2.5 rounded-xl arabic text-sm"
                style={{ background: 'var(--accent)', color: 'white' }}
              >
                أنشئ أول فيديو
              </button>
            )}
          </div>
        )}
      </div>

      {/* New Job Modal */}
      {showNew && (
        <NewJobModal
          channels={channels}
          onClose={() => setShowNew(false)}
          onCreated={handleJobCreated}
        />
      )}
    </div>
  )
}
