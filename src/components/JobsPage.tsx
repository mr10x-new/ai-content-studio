'use client'

import { useState } from 'react'
import { Play, Pause, Square, RefreshCw, Clock, CheckCircle, XCircle, AlertCircle, ChevronDown, ChevronUp, Eye } from 'lucide-react'

type JobStatus = 'completed' | 'processing' | 'queued' | 'failed' | 'pending_approval'

interface Job {
  id: string
  title: string
  channel: string
  status: JobStatus
  progress: number
  currentStep: string
  createdAt: string
  duration?: string
  steps: { name: string; status: 'done' | 'active' | 'pending' | 'error' }[]
}

const demoJobs: Job[] = [
  {
    id: 'job-001',
    title: 'مستقبل الذكاء الاصطناعي في العالم العربي',
    channel: 'قناة المعرفة',
    status: 'processing',
    progress: 65,
    currentStep: 'توليد الصور',
    createdAt: 'منذ 23 دقيقة',
    steps: [
      { name: 'بحث', status: 'done' },
      { name: 'سكريبت', status: 'done' },
      { name: 'صور', status: 'active' },
      { name: 'صوت', status: 'pending' },
      { name: 'مونتاج', status: 'pending' },
      { name: 'مراجعة', status: 'pending' },
    ]
  },
  {
    id: 'job-002',
    title: 'أفضل 10 أدوات برمجية للمطورين 2024',
    channel: 'تقنية بالعربي',
    status: 'pending_approval',
    progress: 100,
    currentStep: 'جاهز للمراجعة',
    createdAt: 'منذ ساعة',
    duration: '11:24',
    steps: [
      { name: 'بحث', status: 'done' },
      { name: 'سكريبت', status: 'done' },
      { name: 'صور', status: 'done' },
      { name: 'صوت', status: 'done' },
      { name: 'مونتاج', status: 'done' },
      { name: 'مراجعة', status: 'active' },
    ]
  },
  {
    id: 'job-003',
    title: 'أسرار الكون: نظرية الأوتار الفائقة',
    channel: 'عالم العلوم',
    status: 'completed',
    progress: 100,
    currentStep: 'تم النشر',
    createdAt: 'منذ 3 ساعات',
    duration: '9:47',
    steps: [
      { name: 'بحث', status: 'done' },
      { name: 'سكريبت', status: 'done' },
      { name: 'صور', status: 'done' },
      { name: 'صوت', status: 'done' },
      { name: 'مونتاج', status: 'done' },
      { name: 'مراجعة', status: 'done' },
    ]
  },
  {
    id: 'job-004',
    title: 'وصفة الكابتشينو المثالية في المنزل',
    channel: 'مطبخي',
    status: 'queued',
    progress: 0,
    currentStep: 'في الانتظار',
    createdAt: 'منذ 5 دقائق',
    steps: [
      { name: 'بحث', status: 'pending' },
      { name: 'سكريبت', status: 'pending' },
      { name: 'صور', status: 'pending' },
      { name: 'صوت', status: 'pending' },
      { name: 'مونتاج', status: 'pending' },
      { name: 'مراجعة', status: 'pending' },
    ]
  },
  {
    id: 'job-005',
    title: 'برنامج تدريبي للمبتدئين - أسبوع كامل',
    channel: 'رياضة وصحة',
    status: 'failed',
    progress: 42,
    currentStep: 'فشل في توليد الصوت',
    createdAt: 'منذ ساعتين',
    steps: [
      { name: 'بحث', status: 'done' },
      { name: 'سكريبت', status: 'done' },
      { name: 'صور', status: 'done' },
      { name: 'صوت', status: 'error' },
      { name: 'مونتاج', status: 'pending' },
      { name: 'مراجعة', status: 'pending' },
    ]
  },
]

const statusConfig = {
  completed: { label: 'مكتمل', color: 'var(--success)', icon: CheckCircle },
  processing: { label: 'جاري المعالجة', color: 'var(--accent)', icon: RefreshCw },
  queued: { label: 'في الانتظار', color: 'var(--text-muted)', icon: Clock },
  failed: { label: 'فشل', color: 'var(--error)', icon: XCircle },
  pending_approval: { label: 'بانتظار الموافقة', color: '#f59e0b', icon: AlertCircle },
}

function JobCard({ job }: { job: Job }) {
  const [expanded, setExpanded] = useState(false)
  const config = statusConfig[job.status]
  const Icon = config.icon

  return (
    <div className="glass rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
      {/* Header */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Status Icon */}
          <div className="mt-1 flex-shrink-0">
            <Icon
              size={20}
              color={config.color}
              style={{
                animation: job.status === 'processing' ? 'spin-slow 2s linear infinite' : undefined
              }}
            />
          </div>

          {/* Title + Meta */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="arabic font-semibold" style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                  {job.title}
                </h3>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{job.channel}</span>
                  <span style={{ color: 'var(--border)' }}>·</span>
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{job.createdAt}</span>
                  {job.duration && (
                    <>
                      <span style={{ color: 'var(--border)' }}>·</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>⏱ {job.duration}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Status Badge */}
              <span
                className="arabic text-xs px-3 py-1 rounded-full flex-shrink-0"
                style={{
                  background: `${config.color}20`,
                  color: config.color,
                  border: `1px solid ${config.color}40`
                }}
              >
                {config.label}
              </span>
            </div>

            {/* Progress Bar */}
            {job.status !== 'queued' && (
              <div className="mt-3">
                <div className="flex justify-between items-center mb-1">
                  <span className="arabic text-xs" style={{ color: 'var(--text-muted)' }}>{job.currentStep}</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{job.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${job.progress}%`,
                      background: job.status === 'failed'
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

      {/* Expanded Steps */}
      {expanded && (
        <div className="px-5 pb-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
            {job.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-1 flex-shrink-0">
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
                  style={{
                    background: step.status === 'done' ? 'var(--success)20'
                      : step.status === 'active' ? 'var(--accent)20'
                        : step.status === 'error' ? 'var(--error)20'
                          : 'var(--border)',
                    border: `1px solid ${
                      step.status === 'done' ? 'var(--success)40'
                        : step.status === 'active' ? 'var(--accent)40'
                          : step.status === 'error' ? 'var(--error)40'
                            : 'transparent'
                    }`
                  }}
                >
                  <span style={{ fontSize: '0.65rem' }}>
                    {step.status === 'done' ? '✓'
                      : step.status === 'active' ? '⟳'
                        : step.status === 'error' ? '✗'
                          : '○'}
                  </span>
                  <span className="arabic text-xs" style={{
                    color: step.status === 'done' ? 'var(--success)'
                      : step.status === 'active' ? 'var(--accent)'
                        : step.status === 'error' ? 'var(--error)'
                          : 'var(--text-muted)'
                  }}>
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
          {job.status === 'processing' && (
            <button
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic"
              style={{ background: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              <Pause size={12} />
              إيقاف مؤقت
            </button>
          )}
          {job.status === 'failed' && (
            <button
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic"
              style={{ background: 'var(--accent)20', color: 'var(--accent)' }}
            >
              <RefreshCw size={12} />
              إعادة المحاولة
            </button>
          )}
          {job.status === 'pending_approval' && (
            <>
              <button
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic"
                style={{ background: 'var(--accent)', color: 'white' }}
              >
                <Eye size={12} />
                معاينة الفيديو
              </button>
              <button
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic"
                style={{ background: 'var(--success)20', color: 'var(--success)' }}
              >
                <Play size={12} />
                موافقة ونشر
              </button>
            </>
          )}
          {job.status === 'queued' && (
            <button
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg arabic"
              style={{ background: 'var(--error)20', color: 'var(--error)' }}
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

export default function JobsPage() {
  const [filter, setFilter] = useState<'all' | JobStatus>('all')
  const [showNew, setShowNew] = useState(false)

  const filters: { key: 'all' | JobStatus; label: string; count: number }[] = [
    { key: 'all', label: 'الكل', count: demoJobs.length },
    { key: 'processing', label: 'جاري', count: demoJobs.filter(j => j.status === 'processing').length },
    { key: 'pending_approval', label: 'بانتظار الموافقة', count: demoJobs.filter(j => j.status === 'pending_approval').length },
    { key: 'queued', label: 'في الانتظار', count: demoJobs.filter(j => j.status === 'queued').length },
    { key: 'completed', label: 'مكتملة', count: demoJobs.filter(j => j.status === 'completed').length },
    { key: 'failed', label: 'فاشلة', count: demoJobs.filter(j => j.status === 'failed').length },
  ]

  const filtered = filter === 'all' ? demoJobs : demoJobs.filter(j => j.status === filter)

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
          className="px-4 py-2.5 rounded-xl font-medium text-sm"
          style={{ background: 'var(--accent)', color: 'white' }}
        >
          + فيديو جديد
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 mb-6 sm:grid-cols-4">
        {[
          { label: 'إجمالي المهام', value: '5', color: 'var(--accent)' },
          { label: 'جاري المعالجة', value: '1', color: 'var(--accent)' },
          { label: 'بانتظار الموافقة', value: '1', color: '#f59e0b' },
          { label: 'مكتملة اليوم', value: '3', color: 'var(--success)' },
        ].map((s, i) => (
          <div key={i} className="glass rounded-xl p-4" style={{ border: '1px solid var(--border)' }}>
            <div style={{ color: s.color, fontSize: '1.5rem', fontWeight: 700 }}>{s.value}</div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {filters.map(f => (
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
                fontSize: '0.65rem'
              }}
            >
              {f.count}
            </span>
          </button>
        ))}
      </div>

      {/* Job List */}
      <div className="flex flex-col gap-4">
        {filtered.map(job => (
          <JobCard key={job.id} job={job} />
        ))}
        {filtered.length === 0 && (
          <div className="text-center py-16" style={{ color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📭</div>
            <p>لا توجد مهام بهذا التصنيف</p>
          </div>
        )}
      </div>

      {/* New Job Modal */}
      {showNew && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => e.target === e.currentTarget && setShowNew(false)}
        >
          <div className="glass rounded-2xl p-6 w-full max-w-md mx-4" style={{ border: '1px solid var(--border)' }}>
            <h2 className="arabic font-bold mb-4" style={{ color: 'var(--text-primary)', fontSize: '1.1rem' }}>
              إنشاء فيديو جديد
            </h2>
            <div className="flex flex-col gap-4">
              <div>
                <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  الموضوع أو الكلمة المفتاحية
                </label>
                <input
                  type="text"
                  placeholder="مثال: مستقبل الذكاء الاصطناعي"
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
                <select
                  className="w-full px-4 py-2.5 rounded-xl arabic"
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    outline: 'none',
                    fontSize: '0.875rem',
                  }}
                >
                  <option>قناة المعرفة</option>
                  <option>تقنية بالعربي</option>
                  <option>عالم العلوم</option>
                  <option>مطبخي</option>
                  <option>رياضة وصحة</option>
                </select>
              </div>
              <div>
                <label className="arabic text-sm block mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  مدة الفيديو المستهدفة
                </label>
                <div className="flex gap-2">
                  {['8-10 دقائق', '10-12 دقائق', '12-15 دقائق'].map((d, i) => (
                    <button
                      key={i}
                      className="flex-1 py-2 rounded-xl text-xs arabic"
                      style={{
                        background: i === 0 ? 'var(--accent)' : 'var(--bg-secondary)',
                        color: i === 0 ? 'white' : 'var(--text-secondary)',
                        border: `1px solid ${i === 0 ? 'transparent' : 'var(--border)'}`,
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 mt-2">
                <button
                  onClick={() => setShowNew(false)}
                  className="flex-1 py-2.5 rounded-xl arabic text-sm"
                  style={{ background: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  إلغاء
                </button>
                <button
                  onClick={() => setShowNew(false)}
                  className="flex-1 py-2.5 rounded-xl arabic text-sm font-medium"
                  style={{ background: 'var(--accent)', color: 'white' }}
                >
                  بدء الإنتاج
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
