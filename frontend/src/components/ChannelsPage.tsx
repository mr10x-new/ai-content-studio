'use client'

import { useEffect, useState, useCallback } from 'react'
import { getChannels, createChannel, deleteChannel, type Channel } from '@/lib/api'

export default function ChannelsPage() {
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Form state
  const [form, setForm] = useState({
    name: '',
    description: '',
    niche: '',
    target_audience: '',
  })

  const load = useCallback(async () => {
    try {
      setError(null)
      const data = await getChannels()
      setChannels(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'فشل تحميل القنوات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    setSubmitting(true)
    try {
      const ch = await createChannel({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        niche: form.niche.trim() || undefined,
        target_audience: form.target_audience.trim() || undefined,
        language: 'ar',
      })
      setChannels((prev: Channel[]) => [ch, ...prev])
      setShowAdd(false)
      setForm({ name: '', description: '', niche: '', target_audience: '' })
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'فشل إنشاء القناة')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`هل تريد حذف قناة "${name}"؟`)) return
    setDeletingId(id)
    try {
      await deleteChannel(id)
      setChannels((prev: Channel[]) => prev.filter((c: Channel) => c.id !== id))
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'فشل حذف القناة')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="arabic" style={{ padding: 32 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 32,
        }}
      >
        <div>
          <h1
            style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}
          >
            القنوات
          </h1>
          <p style={{ color: 'var(--text-muted)', margin: '4px 0 0', fontSize: 14 }}>
            إدارة قنوات يوتيوب الخاصة بك
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: 10,
            padding: '10px 20px',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          + إضافة قناة
        </button>
      </div>

      {/* Loading / error */}
      {loading && (
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 60 }}>
          جاري التحميل...
        </div>
      )}

      {!loading && error && (
        <div
          style={{
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid var(--error)',
            borderRadius: 10,
            padding: '16px 20px',
            color: 'var(--error)',
            marginBottom: 24,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{error}</span>
          <button
            onClick={load}
            style={{
              background: 'var(--error)',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              padding: '6px 14px',
              cursor: 'pointer',
              fontSize: 13,
              fontFamily: 'inherit',
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && channels.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '80px 20px',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 16 }}>📺</div>
          <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
            لا توجد قنوات بعد
          </div>
          <div style={{ fontSize: 14, marginBottom: 24 }}>أضف قناتك الأولى للبدء</div>
          <button
            onClick={() => setShowAdd(true)}
            style={{
              background: 'var(--accent)',
              color: '#fff',
              border: 'none',
              borderRadius: 10,
              padding: '10px 24px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            + إضافة قناة
          </button>
        </div>
      )}

      {/* Channel grid */}
      {!loading && channels.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 20,
          }}
        >
          {channels.map((ch) => (
            <div
              key={ch.id}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: 20,
                transition: 'border-color 0.2s',
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.borderColor = 'var(--border-light)')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.borderColor = 'var(--border)')
              }
            >
              {/* Channel header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: 'linear-gradient(135deg, var(--accent), #8b5cf6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    flexShrink: 0,
                  }}
                >
                  📺
                </div>
                <button
                  onClick={() => handleDelete(ch.id, ch.name)}
                  disabled={deletingId === ch.id}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 4,
                    borderRadius: 6,
                    fontSize: 13,
                    opacity: deletingId === ch.id ? 0.5 : 1,
                  }}
                  title="حذف القناة"
                >
                  {deletingId === ch.id ? '...' : '✕'}
                </button>
              </div>

              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: 4,
                }}
              >
                {ch.name}
              </div>
              {ch.description && (
                <div
                  style={{
                    fontSize: 13,
                    color: 'var(--text-muted)',
                    marginBottom: 12,
                    lineHeight: 1.5,
                  }}
                >
                  {ch.description}
                </div>
              )}

              {/* Tags */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                {ch.niche && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'var(--accent-glow)',
                      color: 'var(--accent-hover)',
                      border: '1px solid rgba(99,102,241,0.3)',
                    }}
                  >
                    {ch.niche}
                  </span>
                )}
                {ch.target_audience && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: 'rgba(34,197,94,0.1)',
                      color: 'var(--success)',
                      border: '1px solid rgba(34,197,94,0.2)',
                    }}
                  >
                    {ch.target_audience}
                  </span>
                )}
              </div>

              {/* Stats */}
              <div
                style={{
                  display: 'flex',
                  gap: 20,
                  borderTop: '1px solid var(--border)',
                  paddingTop: 12,
                }}
              >
                <div>
                  <div
                    style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}
                  >
                    {ch.video_count ?? 0}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>فيديو</div>
                </div>
                <div>
                  <div
                    style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}
                  >
                    {(ch.total_views ?? 0).toLocaleString('ar-SA')}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>مشاهدة</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add channel modal */}
      {showAdd && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            backdropFilter: 'blur(4px)',
          }}
          onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}
        >
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              padding: 32,
              width: '100%',
              maxWidth: 480,
            }}
          >
            <h2
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: 24,
                marginTop: 0,
              }}
            >
              إضافة قناة جديدة
            </h2>
            <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  اسم القناة *
                </label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  placeholder="مثال: قناة التقنية العربية"
                  style={{
                    width: '100%',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                    direction: 'rtl',
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  الوصف
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="وصف مختصر للقناة..."
                  rows={3}
                  style={{
                    width: '100%',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                    resize: 'vertical',
                    direction: 'rtl',
                  }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                    التخصص
                  </label>
                  <input
                    value={form.niche}
                    onChange={(e) => setForm((f) => ({ ...f, niche: e.target.value }))}
                    placeholder="تقنية، رياضة..."
                    style={{
                      width: '100%',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '10px 14px',
                      color: 'var(--text-primary)',
                      fontSize: 14,
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      direction: 'rtl',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                    الجمهور المستهدف
                  </label>
                  <input
                    value={form.target_audience}
                    onChange={(e) => setForm((f) => ({ ...f, target_audience: e.target.value }))}
                    placeholder="شباب، مهنيون..."
                    style={{
                      width: '100%',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '10px 14px',
                      color: 'var(--text-primary)',
                      fontSize: 14,
                      fontFamily: 'inherit',
                      boxSizing: 'border-box',
                      direction: 'rtl',
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '10px 20px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontFamily: 'inherit',
                  }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.name.trim()}
                  style={{
                    background: submitting ? 'var(--border)' : 'var(--accent)',
                    border: 'none',
                    borderRadius: 8,
                    padding: '10px 20px',
                    color: '#fff',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    fontSize: 14,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                  }}
                >
                  {submitting ? 'جاري الإنشاء...' : 'إنشاء القناة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
