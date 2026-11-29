'use client'

import { useState, useEffect, useCallback } from 'react'
import { type Page } from '@/app/page'
import {
  getJobs, getJobStats, getChannels,
  type Job, type JobStats, type Channel,
} from '../lib/api'

// ─── helpers ────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `منذ ${mins} دقيقة`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `منذ ${hours} ساعة`
  return `منذ ${Math.floor(hours / 24)} يوم`
}

function statusLabel(status: string): string {
  const MAP: Record<string, string> = {
    completed: 'مكتمل',
    published: 'منشور',
    processing: 'قيد المعالجة',
    queued: 'في الانتظار',
    pending: 'في الانتظار',
    researching: 'جاري البحث',
    scripting: 'كتابة السكربت',
    generating_audio: 'توليد الصوت',
    generating_images: 'توليد الصور',
    assembling: 'تجميع الفيديو',
    publishing: 'جاري الرفع',
    review: 'بانتظار المراجعة',
    pending_approval: 'بانتظار الموافقة',
    failed: 'فشل',
  }
  return MAP[status] ?? status
}

function statusColor(status: string): string {
  const MAP: Record<string, string> = {
    completed: 'var(--success)',
    processing: 'var(--accent)',
    queued: 'var(--info)',
    failed: 'var(--error)',
    pending_approval: 'var(--warning)',
  }
  return MAP[status] ?? 'var(--text-muted)'
}

// Steps shown in the pipeline bar
const PIPELINE_STEPS = [
  { stepAr: 'بحث', icon: '🔍', key: 'research' },
  { stepAr: 'سكريبت', icon: '📝', key: 'script' },
  { stepAr: 'صور', icon: '🖼️', key: 'images' },
  { stepAr: 'صوت', icon: '🎙️', key: 'audio' },
  { stepAr: 'مونتاج', icon: '🎬', key: 'render' },
  { stepAr: 'نشر', icon: '🚀', key: 'upload' },
]

/** Guess current pipeline step index from job.current_step string */
function guessStep(currentStep: string): number {
  const s = currentStep.toLowerCase()
  if (s.includes('upload') || s.includes('رفع')) return 5
  if (s.includes('render') || s.includes('مونتاج') || s.includes('ffmpeg')) return 4
  if (s.includes('audio') || s.includes('صوت') || s.includes('tts')) return 3
  if (s.includes('image') || s.includes('صور')) return 2
  if (s.includes('script') || s.includes('سكريبت') || s.includes('llm')) return 1
  return 0 // research / default
}

// ─── component ──────────────────────────────────────────────────────────────

interface DashboardOverviewProps {
  onNavigate: (page: Page) => void
}

export default function DashboardOverview({ onNavigate }: DashboardOverviewProps) {
  const [stats, setStats] = useState<JobStats | null>(null)
  const [recentJobs, setRecentJobs] = useState<Job[]>([])
  const [channels, setChannels] = useState<Channel[]>([])
  const [activeJob, setActiveJob] = useState<Job | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (silent = false) => {
    try {
      const [jobsData, statsData, channelsData] = await Promise.all([
        getJobs(),
        getJobStats(),
        getChannels(),
      ])
      setStats(statsData)
      setChannels(channelsData)
      // Most recent 4 jobs for the recent-jobs list
      setRecentJobs(jobsData.slice(0, 4))
      // Pick the most recent processing job for the pipeline visualizer
      const processing = jobsData.find((j) => j.status === 'processing')
      setActiveJob(processing ?? null)
    } catch {
      // silent — dashboard degraded gracefully; individual sections show "—"
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  // Initial load + 15s refresh
  useEffect(() => {
    load()
    const id = setInterval(() => load(true), 15000)
    return () => clearInterval(id)
  }, [load])

  // ── derived stat tiles ──────────────────────────────────────────────────
  const statTiles = [
    {
      labelAr: 'مقاطع مكتملة',
      value: loading ? '…' : String(stats?.completed ?? 0),
      sub: 'إجمالي',
      color: 'var(--success)',
      icon: '✓',
    },
    {
      labelAr: 'قيد التشغيل',
      value: loading ? '…' : String((stats?.processing ?? 0) + (stats?.queued ?? 0)),
      sub: 'مهام نشطة',
      color: 'var(--accent)',
      icon: '◎',
    },
    {
      labelAr: 'القنوات',
      value: loading ? '…' : String(channels.length),
      sub: 'قنوات مرتبطة',
      color: '#f59e0b',
      icon: '▶',
    },
    {
      labelAr: 'بانتظار الموافقة',
      value: loading ? '…' : String(stats?.pending_approval ?? 0),
      sub: 'تحتاج مراجعتك',
      color: 'var(--warning)',
      icon: '⏳',
    },
  ]

  // ── pipeline active step ────────────────────────────────────────────────
  const pipelineStep = activeJob ? guessStep(activeJob.current_step) : -1

  return (
    <div className="p-6 space-y-6 arabic" dir="rtl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold gradient-text mb-1">لوحة التحكم</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {loading ? 'جارٍ تحميل البيانات…' : 'مرحباً! النظام يعمل بكفاءة 🎯'}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statTiles.map((stat) => (
          <div
            key={stat.labelAr}
            className="rounded-2xl p-4 glass"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-start justify-between mb-3">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{stat.labelAr}</span>
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
                style={{ background: stat.color + '22', color: stat.color }}
              >
                {stat.icon}
              </span>
            </div>
            <div className="font-black text-3xl" style={{ color: stat.color }}>{stat.value}</div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Pipeline visualizer */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
      >
        <h2 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>سير العمل التلقائي</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {PIPELINE_STEPS.map((step, i) => {
            const done = pipelineStep >= 0 && i < pipelineStep
            const active = pipelineStep >= 0 && i === pipelineStep
            return (
              <div key={step.stepAr} className="flex items-center gap-2">
                <div
                  className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl"
                  style={{
                    background: active
                      ? 'var(--accent-glow)'
                      : done
                      ? 'rgba(16,185,129,0.12)'
                      : 'var(--bg-secondary)',
                    border: active
                      ? '1px solid rgba(99,102,241,0.5)'
                      : done
                      ? '1px solid rgba(16,185,129,0.3)'
                      : '1px solid var(--border)',
                  }}
                >
                  <span className="text-lg">{step.icon}</span>
                  <span
                    className="text-xs"
                    style={{
                      color: active
                        ? 'var(--accent-hover)'
                        : done
                        ? 'var(--success)'
                        : 'var(--text-muted)',
                    }}
                  >
                    {step.stepAr}
                  </span>
                </div>
                {i < PIPELINE_STEPS.length - 1 && (
                  <div
                    className="w-6 h-0.5 rounded-full"
                    style={{ background: done ? 'var(--success)' : active ? 'var(--accent)' : 'var(--border)' }}
                  />
                )}
              </div>
            )
          })}
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          {activeJob
            ? `⚡ جارٍ المعالجة: "${activeJob.title}" — ${activeJob.current_step}`
            : pipelineStep === -1
            ? '💤 لا توجد مهام نشطة حالياً'
            : '✅ جميع المهام مكتملة'}
        </p>
      </div>

      {/* Recent jobs */}
      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>آخر المهام</h2>
          <button
            onClick={() => onNavigate('jobs')}
            className="text-xs px-3 py-1 rounded-lg transition-colors"
            style={{ color: 'var(--accent-hover)', background: 'var(--accent-glow)' }}
          >
            عرض الكل
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl animate-pulse"
                style={{ background: 'var(--bg-secondary)' }}
              />
            ))}
          </div>
        ) : recentJobs.length === 0 ? (
          <div className="text-center py-8" style={{ color: 'var(--text-muted)' }}>
            <div className="text-3xl mb-2">🎬</div>
            <p className="text-sm">لا توجد مهام بعد</p>
            <button
              onClick={() => onNavigate('jobs')}
              className="mt-3 text-xs px-4 py-2 rounded-lg"
              style={{ background: 'var(--accent-glow)', color: 'var(--accent-hover)' }}
            >
              ابدأ أول مهمة
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {recentJobs.map((job) => {
              const isLong = (job.duration ?? '') !== '' ? parseInt(job.duration ?? '0') > 120 : true
              const color = statusColor(job.status)
              return (
                <div
                  key={job.id}
                  className="flex items-center gap-3 p-3 rounded-xl transition-colors"
                  style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold"
                    style={{
                      background: isLong ? '#6366f122' : '#f59e0b22',
                      color: isLong ? 'var(--accent-hover)' : '#f59e0b',
                    }}
                  >
                    {isLong ? '8م' : '60ث'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                      {job.title}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {job.channel_name} · {timeAgo(job.created_at)}
                    </div>
                  </div>
                  {/* progress bar for active jobs */}
                  {job.status === 'processing' && (
                    <div className="w-16 flex flex-col items-end gap-0.5 flex-shrink-0">
                      <div
                        className="text-xs"
                        style={{ color: 'var(--accent-hover)' }}
                      >
                        {job.progress}%
                      </div>
                      <div
                        className="w-full h-1 rounded-full"
                        style={{ background: 'var(--bg-primary)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${job.progress}%`, background: 'var(--accent)' }}
                        />
                      </div>
                    </div>
                  )}
                  <div
                    className="text-xs px-2 py-1 rounded-lg flex-shrink-0"
                    style={{ color, background: color + '22' }}
                  >
                    {statusLabel(job.status)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => onNavigate('channels')}
          className="rounded-2xl p-4 text-right transition-all hover:scale-[1.02]"
          style={{ background: 'linear-gradient(135deg, #6366f1, #818cf8)', color: 'white' }}
        >
          <div className="text-2xl mb-2">📡</div>
          <div className="font-semibold">إضافة قناة</div>
          <div className="text-xs opacity-80 mt-0.5">ربط قناة يوتيوب جديدة</div>
        </button>
        <button
          onClick={() => onNavigate('jobs')}
          className="rounded-2xl p-4 text-right transition-all hover:scale-[1.02]"
          style={{ background: 'linear-gradient(135deg, #10b981, #34d399)', color: 'white' }}
        >
          <div className="text-2xl mb-2">🎬</div>
          <div className="font-semibold">فيديو جديد</div>
          <div className="text-xs opacity-80 mt-0.5">بدء مهمة إنتاج جديدة</div>
        </button>
      </div>
    </div>
  )
}
