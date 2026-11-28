'use client'

import { useState, useEffect, useRef } from 'react'
import {
  getSettings,
  updateSettings,
  getHealth,
  getVoiceSamples,
  uploadVoiceSample,
  type SystemSettings,
  type ServiceHealth,
  type VoiceSample,
} from '@/lib/api'

// ─── Reusable primitives ──────────────────────────────────────────────────────

function Toggle({
  enabled,
  onChange,
  disabled,
}: {
  enabled: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!enabled)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        enabled ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  hint,
  disabled,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  hint?: string
  disabled?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-[var(--text-primary)]">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
      />
      {hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  )
}

function SettingsSection({
  title,
  icon,
  children,
}: {
  title: string
  icon: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border)] overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--border)] flex items-center gap-3">
        <span className="text-xl">{icon}</span>
        <h3 className="font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      <div className="p-6 space-y-5">{children}</div>
    </div>
  )
}

function StatusBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
        connected
          ? 'bg-green-500/10 text-green-400'
          : 'bg-red-500/10 text-red-400'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'}`} />
      {connected ? 'متصل' : 'غير متصل'}
    </span>
  )
}

// ─── Sub-sections ─────────────────────────────────────────────────────────────

function YouTubeSettings({
  settings,
  onChange,
}: {
  settings: SystemSettings
  onChange: (patch: Partial<SystemSettings>) => void
}) {
  const [showKey, setShowKey] = useState(false)
  const [showSecret, setShowSecret] = useState(false)

  const hasCredentials = !!(settings.youtube_api_key || settings.youtube_client_id)

  return (
    <SettingsSection title="يوتيوب" icon="📺">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">حالة الاتصال</p>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {hasCredentials ? 'بيانات API مُعبَّأة' : 'أدخل بيانات الوصول أدناه'}
          </p>
        </div>
        <StatusBadge connected={hasCredentials} />
      </div>

      <div className="grid gap-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-primary)]">مفتاح API</label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={settings.youtube_api_key ?? ''}
              onChange={(e) => onChange({ youtube_api_key: e.target.value })}
              placeholder="AIza..."
              className="w-full px-3 py-2 pr-10 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              {showKey ? '🙈' : '👁'}
            </button>
          </div>
        </div>

        <InputField
          label="Client ID"
          value={settings.youtube_client_id ?? ''}
          onChange={(v) => onChange({ youtube_client_id: v })}
          placeholder="xxx.apps.googleusercontent.com"
        />

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-primary)]">Client Secret</label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={settings.youtube_client_secret ?? ''}
              onChange={(e) => onChange({ youtube_client_secret: e.target.value })}
              placeholder="GOCSPX-..."
              className="w-full px-3 py-2 pr-10 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors text-sm"
            />
            <button
              type="button"
              onClick={() => setShowSecret((v) => !v)}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              {showSecret ? '🙈' : '👁'}
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--border)] pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">رفع خاص تلقائياً</p>
            <p className="text-xs text-[var(--text-muted)]">كل الفيديوهات ترفع كـ"خاص" أولاً — مطلوب مراجعتك قبل النشر</p>
          </div>
          <Toggle enabled={true} onChange={() => {}} disabled />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">إشعار عند الجاهزية</p>
            <p className="text-xs text-[var(--text-muted)]">تلقّ إشعاراً عندما يكون الفيديو جاهزاً للمراجعة</p>
          </div>
          <Toggle
            enabled={settings.notify_on_ready ?? false}
            onChange={(v) => onChange({ notify_on_ready: v })}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-primary)]">الفئة الافتراضية</label>
          <select
            value={settings.default_category ?? '22'}
            onChange={(e) => onChange({ default_category: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors text-sm"
          >
            <option value="22">الناس والمدونات</option>
            <option value="27">التعليم</option>
            <option value="28">العلوم والتكنولوجيا</option>
            <option value="24">الترفيه</option>
            <option value="25">الأخبار والسياسة</option>
          </select>
        </div>
      </div>

      <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-4 py-3">
        <p className="text-xs text-yellow-400">
          🔒 لا يُنشر أي فيديو تلقائياً — يجب مراجعتك والموافقة اليدوية قبل أي نشر
        </p>
      </div>
    </SettingsSection>
  )
}

function VoiceSettings() {
  const [samples, setSamples] = useState<VoiceSample[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [permissionConfirmed, setPermissionConfirmed] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    getVoiceSamples()
      .then((data) => { if (alive) setSamples(data) })
      .catch((e) => { if (alive) setError(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  async function handleUpload() {
    if (!selectedFile || !permissionConfirmed) return
    setUploading(true)
    setUploadError(null)
    setUploadSuccess(null)
    try {
      const result = await uploadVoiceSample(selectedFile)
      setUploadSuccess(`تم رفع العينة "${result.channel_name}" بنجاح`)
      setSelectedFile(null)
      setPermissionConfirmed(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
      // Refresh list
      const updated = await getVoiceSamples()
      setSamples(updated)
    } catch (e: any) {
      setUploadError(e.message ?? 'فشل الرفع')
    } finally {
      setUploading(false)
    }
  }

  function formatDuration(secs: number) {
    const m = Math.floor(secs / 60)
    const s = Math.round(secs % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  return (
    <SettingsSection title="استنساخ الصوت" icon="🎙️">
      {/* Current samples */}
      <div>
        <p className="text-sm font-medium text-[var(--text-primary)] mb-3">عينات الصوت المحفوظة</p>
        {loading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-[var(--bg-secondary)] animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3">
            <p className="text-xs text-red-400">خطأ في تحميل العينات: {error}</p>
          </div>
        ) : samples.length === 0 ? (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] px-4 py-6 text-center">
            <p className="text-sm text-[var(--text-muted)]">لا توجد عينات صوتية مرفوعة بعد</p>
          </div>
        ) : (
          <div className="space-y-2">
            {samples.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-4 py-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]"
              >
                <div className="flex items-center gap-3">
                  <span className="text-lg">🎵</span>
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{s.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDuration(s.duration_seconds)} •{' '}
                      {new Date(s.created_at).toLocaleDateString('ar-SA')}
                    </p>
                  </div>
                </div>
                <StatusBadge connected />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload section */}
      <div className="border-t border-[var(--border)] pt-5 space-y-4">
        <p className="text-sm font-medium text-[var(--text-primary)]">رفع عينة جديدة</p>

        {/* Permission gate — MUST be checked before upload */}
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={permissionConfirmed}
            onChange={(e) => setPermissionConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[var(--border)] accent-[var(--accent)] cursor-pointer"
          />
          <span className="text-sm text-[var(--text-secondary)]">
            أؤكد حصولي على إذن صريح من صاحب الصوت الأصلي لاستخدام هذا الصوت في الاستنساخ
          </span>
        </label>

        {!permissionConfirmed && (
          <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-4 py-3">
            <p className="text-xs text-yellow-400">
              ⚠️ يجب تأكيد الحصول على إذن صاحب الصوت قبل الرفع
            </p>
          </div>
        )}

        <div
          onClick={() => permissionConfirmed && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl px-6 py-8 text-center transition-colors ${
            permissionConfirmed
              ? 'border-[var(--border)] hover:border-[var(--accent)] cursor-pointer'
              : 'border-[var(--border)] opacity-40 cursor-not-allowed'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.wav,.mp3,.flac,.m4a"
            className="hidden"
            disabled={!permissionConfirmed}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) setSelectedFile(f)
            }}
          />
          <p className="text-2xl mb-2">🎤</p>
          <p className="text-sm text-[var(--text-muted)]">
            {selectedFile ? (
              <span className="text-[var(--accent)]">{selectedFile.name}</span>
            ) : (
              'اضغط لاختيار ملف صوتي (WAV, MP3, FLAC)'
            )}
          </p>
          {selectedFile && (
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {(selectedFile.size / 1024 / 1024).toFixed(1)} MB
            </p>
          )}
        </div>

        {uploadError && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3">
            <p className="text-xs text-red-400">❌ {uploadError}</p>
          </div>
        )}
        {uploadSuccess && (
          <div className="rounded-lg border border-green-500/20 bg-green-500/5 px-4 py-3">
            <p className="text-xs text-green-400">✅ {uploadSuccess}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleUpload}
          disabled={!selectedFile || !permissionConfirmed || uploading}
          className="w-full py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {uploading ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              جاري الرفع...
            </>
          ) : (
            '⬆️ رفع العينة'
          )}
        </button>
      </div>
    </SettingsSection>
  )
}

function SystemSettingsSection({
  settings,
  health,
  healthLoading,
  onChange,
}: {
  settings: SystemSettings
  health: ServiceHealth | null
  healthLoading: boolean
  onChange: (patch: Partial<SystemSettings>) => void
}) {
  const services = [
    { key: 'ollama' as const, label: 'Ollama LLM', icon: '🤖' },
    { key: 'tts' as const, label: 'Coqui TTS', icon: '🎙️' },
    { key: 'comfy' as const, label: 'ComfyUI', icon: '🎨' },
    { key: 'redis' as const, label: 'Redis', icon: '📦' },
    { key: 'gpu' as const, label: 'RTX GPU', icon: '⚡' },
  ]

  const diskUsedGb = health
    ? ((health.disk_total_gb ?? 0) - (health.disk_free_gb ?? 0)).toFixed(1)
    : '—'
  const diskTotalGb = health ? (health.disk_total_gb ?? 0).toFixed(0) : '—'
  const diskPercent = health && health.disk_total_gb
    ? Math.round((((health.disk_total_gb ?? 0) - (health.disk_free_gb ?? 0)) / health.disk_total_gb) * 100)
    : 0

  return (
    <SettingsSection title="النظام والخدمات" icon="⚙️">
      {/* Service status */}
      <div>
        <p className="text-sm font-medium text-[var(--text-primary)] mb-3">حالة الخدمات</p>
        {healthLoading ? (
          <div className="grid grid-cols-2 gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-[var(--bg-secondary)] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {services.map(({ key, label, icon }) => (
              <div
                key={key}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]"
              >
                <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                  <span>{icon}</span> {label}
                </span>
                <StatusBadge connected={health?.[key] ?? false} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Disk usage */}
      {health && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-sm font-medium text-[var(--text-primary)]">مساحة القرص</p>
            <p className="text-xs text-[var(--text-muted)]">
              {diskUsedGb} GB / {diskTotalGb} GB
            </p>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                diskPercent > 90 ? 'bg-red-500' : diskPercent > 70 ? 'bg-yellow-500' : 'bg-[var(--accent)]'
              }`}
              style={{ width: `${diskPercent}%` }}
            />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            متاح: {(health.disk_free_gb ?? 0).toFixed(1)} GB
          </p>
        </div>
      )}

      {/* Service URLs */}
      <div className="border-t border-[var(--border)] pt-4 space-y-4">
        <InputField
          label="Ollama URL"
          value={settings.ollama_url}
          onChange={(v) => onChange({ ollama_url: v })}
          placeholder="http://localhost:11434"
          hint="عنوان خادم Ollama المحلي"
        />
        <InputField
          label="ComfyUI URL"
          value={settings.comfy_url}
          onChange={(v) => onChange({ comfy_url: v })}
          placeholder="http://localhost:8188"
          hint="عنوان خادم ComfyUI المحلي"
        />
        <InputField
          label="Coqui TTS URL"
          value={settings.tts_url}
          onChange={(v) => onChange({ tts_url: v })}
          placeholder="http://localhost:5002"
          hint="عنوان خادم Coqui TTS المحلي"
        />
        <InputField
          label="مسار حفظ الفيديوهات"
          value={settings.output_path}
          onChange={(v) => onChange({ output_path: v })}
          placeholder="/home/user/videos"
        />
      </div>

      {/* Performance */}
      <div className="border-t border-[var(--border)] pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">تسريع GPU</p>
            <p className="text-xs text-[var(--text-muted)]">استخدام RTX 5060 لتشفير الفيديو بـ h264_nvenc</p>
          </div>
          <Toggle
            enabled={settings.gpu_acceleration}
            onChange={(v) => onChange({ gpu_acceleration: v })}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--text-primary)]">
            الحد الأقصى للمهام المتزامنة
          </label>
          <select
            value={settings.max_concurrent_jobs}
            onChange={(e) => onChange({ max_concurrent_jobs: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] transition-colors text-sm"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} مهمة
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">تنظيف تلقائي</p>
            <p className="text-xs text-[var(--text-muted)]">حذف ملفات المعالجة المؤقتة بعد الانتهاء</p>
          </div>
          <Toggle
            enabled={settings.auto_cleanup}
            onChange={(v) => onChange({ auto_cleanup: v })}
          />
        </div>
      </div>
    </SettingsSection>
  )
}

function SecuritySettingsSection({
  settings,
  onChange,
}: {
  settings: SystemSettings
  onChange: (patch: Partial<SystemSettings>) => void
}) {
  return (
    <SettingsSection title="الأمان والإشعارات" icon="🔐">
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] px-4 py-4 space-y-2">
        <p className="text-sm font-semibold text-[var(--text-primary)]">سياسة النشر</p>
        {[
          'جميع الفيديوهات ترفع كـ"خاص" على يوتيوب',
          'لا يتم النشر العلني إلا بعد مراجعتك وموافقتك اليدوية',
          'لا توجد عمليات نشر تلقائية — أبداً',
        ].map((rule) => (
          <div key={rule} className="flex items-start gap-2">
            <span className="text-green-400 mt-0.5">✓</span>
            <span className="text-xs text-[var(--text-muted)]">{rule}</span>
          </div>
        ))}
      </div>

      <InputField
        label="Webhook URL للإشعارات"
        value={settings.webhook_url ?? ''}
        onChange={(v) => onChange({ webhook_url: v })}
        placeholder="https://hooks.slack.com/..."
        hint="اختياري — لإرسال إشعار عند جاهزية الفيديو"
      />

      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] px-4 py-4 space-y-2">
        <p className="text-sm font-semibold text-[var(--text-primary)]">ضمانات مالية</p>
        {[
          'لا يُستخدم أي API مدفوع دون موافقتك',
          'لا يوجد اشتراك مدفوع في خط الإنتاج',
          'التكلفة الشهرية: 0 ريال سعودي',
        ].map((rule) => (
          <div key={rule} className="flex items-start gap-2">
            <span className="text-green-400 mt-0.5">✓</span>
            <span className="text-xs text-[var(--text-muted)]">{rule}</span>
          </div>
        ))}
      </div>
    </SettingsSection>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null)
  const [health, setHealth] = useState<ServiceHealth | null>(null)
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [loadingHealth, setLoadingHealth] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  // Local working copy — synced from API on mount
  const [form, setForm] = useState<SystemSettings>({
    ollama_url: 'http://localhost:11434',
    comfy_url: 'http://localhost:8188',
    tts_url: 'http://localhost:5002',
    output_path: '/home/user/videos',
    max_concurrent_jobs: 2,
    auto_cleanup: true,
    gpu_acceleration: true,
    default_category: '22',
    default_language: 'ar',
    notify_on_ready: false,
  })

  useEffect(() => {
    let alive = true

    Promise.all([getSettings(), getHealth()])
      .then(([s, h]) => {
        if (!alive) return
        setSettings(s)
        setForm(s)
        setHealth(h)
      })
      .catch((e) => {
        if (alive) setLoadError(e.message)
      })
      .finally(() => {
        if (alive) {
          setLoadingSettings(false)
          setLoadingHealth(false)
        }
      })

    return () => { alive = false }
  }, [])

  function patch(partial: Partial<SystemSettings>) {
    setForm((prev) => ({ ...prev, ...partial }))
    setDirty(true)
    setSaveSuccess(false)
    setSaveError(null)
  }

  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const updated = await updateSettings(form)
      setSettings(updated)
      setForm(updated)
      setDirty(false)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (e: any) {
      setSaveError(e.message ?? 'فشل الحفظ')
    } finally {
      setSaving(false)
    }
  }

  if (loadingSettings) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-5 border-b border-[var(--border)] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">الإعدادات</h2>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">إدارة ضبط المنصة والخدمات</p>
        </div>

        <div className="flex items-center gap-3">
          {dirty && (
            <span className="text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-full">
              تعديلات غير محفوظة
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="px-5 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {saving ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                جاري الحفظ...
              </>
            ) : (
              '💾 حفظ الإعدادات'
            )}
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {loadError && (
        <div className="mx-6 mt-4 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3">
          <p className="text-sm text-red-400">⚠️ خطأ في تحميل الإعدادات: {loadError} — تعمل على القيم الافتراضية</p>
        </div>
      )}
      {saveError && (
        <div className="mx-6 mt-4 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3">
          <p className="text-sm text-red-400">❌ {saveError}</p>
        </div>
      )}
      {saveSuccess && (
        <div className="mx-6 mt-4 rounded-lg border border-green-500/20 bg-green-500/5 px-4 py-3">
          <p className="text-sm text-green-400">✅ تم حفظ الإعدادات بنجاح</p>
        </div>
      )}

      {/* Sections */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        <YouTubeSettings settings={form} onChange={patch} />
        <VoiceSettings />
        <SystemSettingsSection
          settings={form}
          health={health}
          healthLoading={loadingHealth}
          onChange={patch}
        />
        <SecuritySettingsSection settings={form} onChange={patch} />
      </div>
    </div>
  )
}
