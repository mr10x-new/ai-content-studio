'use client'

import { type Page } from '@/app/page'

const STATS = [
  { labelAr: 'مقاطع مكتملة', value: '24', sub: 'هذا الشهر', color: 'var(--success)', icon: '✓' },
  { labelAr: 'قيد التشغيل', value: '3', sub: 'مهام نشطة', color: 'var(--accent)', icon: '◎' },
  { labelAr: 'القنوات', value: '5', sub: 'قنوات مرتبطة', color: '#f59e0b', icon: '▶' },
  { labelAr: 'وقت التوفير', value: '96h', sub: 'مقارنة بالتحرير اليدوي', color: '#10b981', icon: '⏱' },
]

const RECENT_JOBS = [
  { title: 'تاريخ الحضارة الإسلامية - الجزء الأول', channel: 'قناة المعرفة', status: 'مكتمل', statusEn: 'done', time: 'منذ ساعتين', type: 'long' },
  { title: 'أسرار الذكاء الاصطناعي في 60 ثانية', channel: 'تقنية بالعربي', status: 'قيد المعالجة', statusEn: 'processing', time: 'منذ 20 دقيقة', type: 'short' },
  { title: 'رحلة المريخ - هل سنصل قريباً؟', channel: 'عالم العلوم', status: 'بانتظار الموافقة', statusEn: 'pending', time: 'منذ 5 دقائق', type: 'long' },
  { title: 'وصفة المنسف الأردني الأصيل', channel: 'مطبخي', status: 'مكتمل', statusEn: 'done', time: 'منذ يوم', type: 'short' },
]

const STATUS_COLORS: Record<string, string> = {
  done: 'var(--success)',
  processing: 'var(--accent)',
  pending: '#f59e0b',
  error: 'var(--error)',
}

const PIPELINE = [
  { stepAr: 'بحث', icon: '🔍' },
  { stepAr: 'سكريبت', icon: '📝' },
  { stepAr: 'صور', icon: '🖼️' },
  { stepAr: 'صوت', icon: '🎙️' },
  { stepAr: 'مونتاج', icon: '🎬' },
  { stepAr: 'نشر', icon: '🚀' },
]

interface DashboardOverviewProps {
  onNavigate: (page: Page) => void
}

export default function DashboardOverview({ onNavigate }: DashboardOverviewProps) {
  return (
    <div className="p-6 space-y-6 arabic" dir="rtl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold gradient-text mb-1">لوحة التحكم</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          مرحباً! النظام يعمل بكفاءة 🎯
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map((stat) => (
          <div
            key={stat.labelAr}
            className="rounded-2xl p-4 glass"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
            }}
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
          {PIPELINE.map((step, i) => (
            <div key={step.stepAr} className="flex items-center gap-2">
              <div
                className="flex flex-col items-center gap-1 px-3 py-2 rounded-xl"
                style={{
                  background: i < 3 ? 'var(--accent-glow)' : 'var(--bg-secondary)',
                  border: i < 3 ? '1px solid rgba(99,102,241,0.3)' : '1px solid var(--border)',
                }}
              >
                <span className="text-lg">{step.icon}</span>
                <span className="text-xs" style={{ color: i < 3 ? 'var(--accent-hover)' : 'var(--text-muted)' }}>
                  {step.stepAr}
                </span>
              </div>
              {i < PIPELINE.length - 1 && (
                <div
                  className="w-6 h-0.5 rounded-full"
                  style={{ background: i < 2 ? 'var(--accent)' : 'var(--border)' }}
                />
              )}
            </div>
          ))}
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
          ⚡ الخطوات الثلاث الأولى مكتملة لمهمة &quot;أسرار الذكاء الاصطناعي&quot;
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

        <div className="space-y-3">
          {RECENT_JOBS.map((job) => (
            <div
              key={job.title}
              className="flex items-center gap-3 p-3 rounded-xl transition-colors"
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold"
                style={{
                  background: job.type === 'long' ? '#6366f122' : '#f59e0b22',
                  color: job.type === 'long' ? 'var(--accent-hover)' : '#f59e0b',
                }}
              >
                {job.type === 'long' ? '8م' : '60ث'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                  {job.title}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {job.channel} · {job.time}
                </div>
              </div>
              <div
                className="text-xs px-2 py-1 rounded-lg flex-shrink-0"
                style={{
                  color: STATUS_COLORS[job.statusEn],
                  background: STATUS_COLORS[job.statusEn] + '22',
                }}
              >
                {job.status}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => onNavigate('channels')}
          className="rounded-2xl p-4 text-right transition-all hover:scale-[1.02]"
          style={{
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            color: 'white',
          }}
        >
          <div className="text-2xl mb-2">📡</div>
          <div className="font-semibold">إضافة قناة</div>
          <div className="text-xs opacity-80 mt-0.5">ربط قناة يوتيوب جديدة</div>
        </button>
        <button
          onClick={() => onNavigate('jobs')}
          className="rounded-2xl p-4 text-right transition-all hover:scale-[1.02]"
          style={{
            background: 'linear-gradient(135deg, #10b981, #34d399)',
            color: 'white',
          }}
        >
          <div className="text-2xl mb-2">🎬</div>
          <div className="font-semibold">فيديو جديد</div>
          <div className="text-xs opacity-80 mt-0.5">بدء مهمة إنتاج جديدة</div>
        </button>
      </div>
    </div>
  )
}
