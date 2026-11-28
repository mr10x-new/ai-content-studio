'use client'

import { useEffect, useState } from 'react'
import { getHealth, type ServiceHealth } from '@/lib/api'

type Page = 'dashboard' | 'channels' | 'jobs' | 'settings'

interface SidebarProps {
  currentPage: Page
  onNavigate: (page: Page) => void
}

const NAV_ITEMS: { id: Page; label: string; icon: React.ReactNode }[] = [
  {
    id: 'dashboard',
    label: 'لوحة التحكم',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    id: 'channels',
    label: 'القنوات',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
        <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" />
      </svg>
    ),
  },
  {
    id: 'jobs',
    label: 'المهام',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'الإعدادات',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.07 4.93l-1.41 1.41M4.93 4.93l1.41 1.41M12 2v2M12 20v2M2 12h2M20 12h2M17.66 17.66l-1.41-1.41M6.34 17.66l1.41-1.41" />
      </svg>
    ),
  },
]

export default function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  const [health, setHealth] = useState<ServiceHealth | null>(null)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)

  useEffect(() => {
    let alive = true

    async function check() {
      try {
        const h = await getHealth()
        if (alive) {
          setHealth(h)
          setLastChecked(new Date())
        }
      } catch {
        if (alive) {
          setHealth({
            status: 'unhealthy',
            services: { ollama: false, tts: false, redis: false, celery: false },
          })
          setLastChecked(new Date())
        }
      }
    }

    check()
    const timer = setInterval(check, 30_000) // poll every 30 s
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  const services = health
    ? [
        { label: 'Ollama', ok: health.services?.ollama },
        { label: 'TTS', ok: health.services?.tts },
        { label: 'Redis', ok: health.services?.redis },
        { label: 'Celery', ok: health.services?.celery },
      ]
    : [
        { label: 'Ollama', ok: null },
        { label: 'TTS', ok: null },
        { label: 'Redis', ok: null },
        { label: 'Celery', ok: null },
      ]

  return (
    <aside
      className="arabic"
      style={{
        width: 240,
        minHeight: '100vh',
        background: 'var(--bg-secondary)',
        borderLeft: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 0',
      }}
    >
      {/* Logo */}
      <div style={{ padding: '0 20px 32px', borderBottom: '1px solid var(--border)' }}>
        <div
          className="animate-pulse-glow"
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
            fontSize: 22,
          }}
        >
          🎬
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
          AI Content Studio
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
          استوديو المحتوى
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '16px 12px' }}>
        {NAV_ITEMS.map((item) => {
          const active = currentPage === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 10,
                border: active ? '1px solid rgba(99,102,241,0.3)' : '1px solid transparent',
                background: active ? 'var(--accent-glow)' : 'transparent',
                color: active ? 'var(--accent-hover)' : 'var(--text-secondary)',
                cursor: 'pointer',
                marginBottom: 4,
                transition: 'all 0.2s',
                textAlign: 'right',
                fontSize: 14,
                fontFamily: 'inherit',
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.background = 'var(--bg-card)'
                  e.currentTarget.style.color = 'var(--text-primary)'
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = 'var(--text-secondary)'
                }
              }}
            >
              <span style={{ opacity: active ? 1 : 0.7 }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Service health */}
      <div
        style={{
          padding: '16px 20px',
          borderTop: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            marginBottom: 10,
          }}
        >
          حالة الخدمات
        </div>
        {services.map((s) => (
          <div
            key={s.label}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{s.label}</span>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background:
                  s.ok === null
                    ? 'var(--text-muted)'
                    : s.ok
                    ? 'var(--success)'
                    : 'var(--error)',
                display: 'inline-block',
                boxShadow:
                  s.ok === true
                    ? '0 0 6px rgba(34, 197, 94, 0.5)'
                    : s.ok === false
                    ? '0 0 6px rgba(239, 68, 68, 0.5)'
                    : 'none',
                transition: 'all 0.3s',
              }}
              title={
                s.ok === null
                  ? 'جاري الفحص...'
                  : s.ok
                  ? 'يعمل'
                  : 'متوقف'
              }
            />
          </div>
        ))}
        {lastChecked && (
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6 }}>
            آخر فحص: {lastChecked.toLocaleTimeString('ar-SA')}
          </div>
        )}
      </div>
    </aside>
  )
}
