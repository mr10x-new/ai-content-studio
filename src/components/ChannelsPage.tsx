'use client'

import { useState } from 'react'

const DEMO_CHANNELS = [
  {
    id: 1,
    name: 'قناة المعرفة',
    handle: '@knowledge_ar',
    subs: '12.4K',
    videos: 48,
    niche: 'تاريخ وثقافة',
    avatar: '📚',
    color: '#6366f1',
    connected: true,
  },
  {
    id: 2,
    name: 'تقنية بالعربي',
    handle: '@tech_arabic',
    subs: '8.2K',
    videos: 31,
    niche: 'تكنولوجيا وذكاء اصطناعي',
    avatar: '💻',
    color: '#10b981',
    connected: true,
  },
  {
    id: 3,
    name: 'عالم العلوم',
    handle: '@science_world_ar',
    subs: '5.7K',
    videos: 22,
    niche: 'علوم وفضاء',
    avatar: '🔬',
    color: '#f59e0b',
    connected: true,
  },
  {
    id: 4,
    name: 'مطبخي',
    handle: '@my_kitchen_sa',
    subs: '3.1K',
    videos: 15,
    niche: 'طبخ ووصفات سعودية',
    avatar: '👨‍🍳',
    color: '#ef4444',
    connected: true,
  },
  {
    id: 5,
    name: 'رياضة وصحة',
    handle: '@fitness_ar',
    subs: '1.8K',
    videos: 9,
    niche: 'لياقة بدنية',
    avatar: '💪',
    color: '#8b5cf6',
    connected: false,
  },
]

export default function ChannelsPage() {
  const [showAdd, setShowAdd] = useState(false)

  return (
    <div className="p-6 space-y-6 arabic" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold gradient-text mb-1">القنوات</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            إدارة قنوات يوتيوب المرتبطة بالاستوديو
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all hover:scale-[1.02]"
          style={{
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            color: 'white',
          }}
        >
          <span>+</span>
          <span>قناة جديدة</span>
        </button>
      </div>

      {/* Stats bar */}
      <div
        className="rounded-2xl p-4 flex items-center gap-6"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
      >
        {[
          { label: 'إجمالي القنوات', value: '5' },
          { label: 'مرتبطة', value: '4' },
          { label: 'إجمالي المشتركين', value: '31.2K' },
          { label: 'إجمالي المقاطع', value: '125' },
        ].map((s) => (
          <div key={s.label} className="flex-1 text-center">
            <div className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{s.value}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Channels grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DEMO_CHANNELS.map((ch) => (
          <div
            key={ch.id}
            className="rounded-2xl p-5 relative overflow-hidden transition-all hover:scale-[1.01]"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
          >
            {/* Color accent */}
            <div
              className="absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl opacity-10"
              style={{ background: ch.color }}
            />

            <div className="flex items-start gap-4 relative">
              {/* Avatar */}
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ background: ch.color + '22', border: `1px solid ${ch.color}44` }}
              >
                {ch.avatar}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>{ch.name}</span>
                  {ch.connected ? (
                    <span
                      className="text-xs px-1.5 py-0.5 rounded-md"
                      style={{ background: 'var(--success-glow)', color: 'var(--success)' }}
                    >
                      مرتبطة ✓
                    </span>
                  ) : (
                    <span
                      className="text-xs px-1.5 py-0.5 rounded-md"
                      style={{ background: '#f59e0b22', color: '#f59e0b' }}
                    >
                      غير مرتبطة
                    </span>
                  )}
                </div>
                <div className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>{ch.handle}</div>
                <div
                  className="text-xs px-2 py-0.5 rounded-lg inline-block"
                  style={{ background: ch.color + '22', color: ch.color }}
                >
                  {ch.niche}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div
              className="flex items-center gap-4 mt-4 pt-4"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              <div>
                <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{ch.subs}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>مشترك</div>
              </div>
              <div>
                <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{ch.videos}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>مقطع</div>
              </div>
              <div className="flex-1" />
              <button
                className="text-xs px-3 py-1.5 rounded-xl transition-colors"
                style={{
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                }}
              >
                إنشاء فيديو
              </button>
            </div>
          </div>
        ))}

        {/* Add channel card */}
        <button
          onClick={() => setShowAdd(true)}
          className="rounded-2xl p-5 flex flex-col items-center justify-center gap-3 transition-all hover:scale-[1.01]"
          style={{
            background: 'var(--bg-card)',
            border: '2px dashed var(--border)',
            color: 'var(--text-muted)',
            minHeight: 160,
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
            style={{ background: 'var(--bg-secondary)' }}
          >
            +
          </div>
          <div className="text-sm font-medium">ربط قناة جديدة</div>
          <div className="text-xs opacity-60">عبر YouTube Data API v3</div>
        </button>
      </div>

      {/* Add channel modal */}
      {showAdd && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={() => setShowAdd(false)}
        >
          <div
            className="rounded-2xl p-6 w-full max-w-md mx-4"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-lg mb-4" style={{ color: 'var(--text-primary)' }}>
              ربط قناة يوتيوب
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>اسم القناة</label>
                <input
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="مثال: قناة التعليم العربي"
                />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>YouTube Channel ID</label>
                <input
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="UCxxxxxxxxxxxxxxxxxx"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>التخصص</label>
                <input
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                  }}
                  placeholder="مثال: علوم وتكنولوجيا"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowAdd(false)}
                className="flex-1 py-2 rounded-xl text-sm"
                style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}
              >
                إلغاء
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="flex-1 py-2 rounded-xl text-sm font-medium"
                style={{ background: 'linear-gradient(135deg, #6366f1, #818cf8)', color: 'white' }}
              >
                ربط القناة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
