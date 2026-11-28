'use client'

import { useState } from 'react'
import {
  Youtube,
  Mic,
  Server,
  Shield,
  Save,
  Eye,
  EyeOff,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Volume2,
  Cpu,
  HardDrive,
  Globe,
  Bell,
  Trash2,
  Upload,
} from 'lucide-react'

type SettingsTab = 'youtube' | 'voice' | 'system' | 'security'

interface ToggleProps {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
}

function Toggle({ checked, onChange, label, description }: ToggleProps) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-medium arabic" style={{ color: 'var(--text-primary)' }}>
          {label}
        </p>
        {description && (
          <p className="text-xs mt-0.5 arabic" style={{ color: 'var(--text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--bg-hover)',
        }}
      >
        <span
          className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200"
          style={{ transform: checked ? 'translateX(1.375rem)' : 'translateX(0.25rem)' }}
        />
      </button>
    </div>
  )
}

interface InputFieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  hint?: string
  masked?: boolean
  dir?: 'ltr' | 'rtl'
}

function InputField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  hint,
  masked,
  dir = 'ltr',
}: InputFieldProps) {
  const [show, setShow] = useState(false)

  return (
    <div className="mb-5">
      <label className="block text-sm font-medium mb-1.5 arabic" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </label>
      <div className="relative">
        <input
          type={masked && !show ? 'password' : type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          dir={dir}
          className="w-full px-4 py-2.5 rounded-lg text-sm border outline-none transition-colors"
          style={{
            background: 'var(--bg-primary)',
            borderColor: 'var(--border)',
            color: 'var(--text-primary)',
            fontFamily: dir === 'ltr' ? 'monospace' : 'inherit',
          }}
          onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
          onBlur={e => (e.currentTarget.style.borderColor = 'var(--border)')}
        />
        {masked && (
          <button
            onClick={() => setShow(!show)}
            className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {hint && (
        <p className="text-xs mt-1.5 arabic" style={{ color: 'var(--text-muted)' }}>
          {hint}
        </p>
      )}
    </div>
  )
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div
      className="rounded-xl p-6 mb-5 border"
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      <h3 className="text-base font-semibold mb-4 arabic" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      {children}
    </div>
  )
}

function StatusBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
      style={{
        background: connected ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
        color: connected ? 'var(--success)' : 'var(--error)',
      }}
    >
      {connected ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
      {connected ? 'متصل' : 'غير متصل'}
    </span>
  )
}

// ─── YouTube Settings ─────────────────────────────────────────────────────────
function YouTubeSettings() {
  const [apiKey, setApiKey] = useState('AIzaSy••••••••••••••••••••••••••••••••')
  const [clientId, setClientId] = useState('123456789-••••••••••••.apps.googleusercontent.com')
  const [clientSecret, setClientSecret] = useState('')
  const [autoPrivate, setAutoPrivate] = useState(true)
  const [notifyOnReady, setNotifyOnReady] = useState(true)
  const [defaultCategory, setDefaultCategory] = useState('22')
  const [defaultLanguage, setDefaultLanguage] = useState('ar')

  return (
    <>
      <SettingsSection title="🔑 مفاتيح YouTube API">
        <div
          className="flex items-center justify-between p-3 rounded-lg mb-5"
          style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}
        >
          <div className="flex items-center gap-2">
            <Youtube size={16} style={{ color: 'var(--accent)' }} />
            <span className="text-sm arabic" style={{ color: 'var(--text-secondary)' }}>
              حساب Google المرتبط
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              x100mr10xmr10x@gmail.com
            </span>
            <StatusBadge connected={true} />
          </div>
        </div>

        <InputField
          label="YouTube Data API Key"
          value={apiKey}
          onChange={setApiKey}
          masked
          placeholder="AIzaSy..."
          hint="تجده في Google Cloud Console → APIs & Services → Credentials"
        />
        <InputField
          label="OAuth Client ID"
          value={clientId}
          onChange={setClientId}
          masked
          placeholder="XXXXXXXXX.apps.googleusercontent.com"
        />
        <InputField
          label="OAuth Client Secret"
          value={clientSecret}
          onChange={setClientSecret}
          masked
          placeholder="GOCSPX-..."
        />

        <button
          className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg transition-colors mt-1"
          style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}
        >
          <RefreshCw size={14} />
          <span className="arabic">تحديث التوثيق</span>
        </button>
      </SettingsSection>

      <SettingsSection title="⚙️ إعدادات النشر الافتراضية">
        <div
          className="flex items-center gap-2 p-3 rounded-lg mb-5"
          style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}
        >
          <Shield size={16} style={{ color: '#f59e0b' }} />
          <p className="text-xs arabic" style={{ color: '#f59e0b' }}>
            جميع الفيديوهات تُرفع خاصة أولاً — يجب موافقتك اليدوية قبل أي نشر عام
          </p>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <Toggle
            checked={autoPrivate}
            onChange={setAutoPrivate}
            label="رفع خاص دائماً"
            description="لا يُنشر أي فيديو بشكل عام دون موافقتك"
          />
          <Toggle
            checked={notifyOnReady}
            onChange={setNotifyOnReady}
            label="إشعار عند جاهزية الفيديو للمراجعة"
            description="تلقي تنبيه في لوحة التحكم عند كل فيديو جاهز"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-sm mb-1.5 arabic" style={{ color: 'var(--text-secondary)' }}>
              تصنيف يوتيوب الافتراضي
            </label>
            <select
              value={defaultCategory}
              onChange={e => setDefaultCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg text-sm border outline-none arabic"
              style={{
                background: 'var(--bg-primary)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="22">People &amp; Blogs</option>
              <option value="28">Science &amp; Technology</option>
              <option value="27">Education</option>
              <option value="24">Entertainment</option>
              <option value="25">News &amp; Politics</option>
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1.5 arabic" style={{ color: 'var(--text-secondary)' }}>
              لغة الفيديو الافتراضية
            </label>
            <select
              value={defaultLanguage}
              onChange={e => setDefaultLanguage(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg text-sm border outline-none arabic"
              style={{
                background: 'var(--bg-primary)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </SettingsSection>
    </>
  )
}

// ─── Voice Settings ───────────────────────────────────────────────────────────
function VoiceSettings() {
  const [voiceName, setVoiceName] = useState('السعودي')
  const [voiceSpeed, setVoiceSpeed] = useState('1.0')
  const [sampleLoaded, setSampleLoaded] = useState(true)
  const [emotionBlend, setEmotionBlend] = useState(true)
  const [silenceTrim, setSilenceTrim] = useState(true)

  return (
    <>
      <SettingsSection title="🎙️ نموذج الصوت (Voice Clone)">
        <div
          className="flex items-center justify-between p-4 rounded-lg mb-5"
          style={{ background: 'var(--bg-hover)', border: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(99,102,241,0.15)' }}
            >
              <Mic size={20} style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <p className="text-sm font-medium arabic" style={{ color: 'var(--text-primary)' }}>
                {voiceName}
              </p>
              <p className="text-xs arabic" style={{ color: 'var(--text-muted)' }}>
                مصدر: مقطع يوتيوب — Coqui XTTS v2
              </p>
            </div>
          </div>
          <StatusBadge connected={sampleLoaded} />
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <button
            className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm border transition-colors arabic"
            style={{
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
              background: 'rgba(99,102,241,0.08)',
            }}
          >
            <Upload size={14} />
            رفع مقطع جديد
          </button>
          <button
            className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm border transition-colors arabic"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)', background: 'transparent' }}
          >
            <Volume2 size={14} />
            اختبار الصوت
          </button>
        </div>

        <div
          className="p-3 rounded-lg text-xs arabic"
          style={{ background: 'rgba(99,102,241,0.06)', color: 'var(--text-muted)' }}
        >
          💡 لاستنساخ صوت جديد: ارفع مقطع صوتي نظيف (10-30 ثانية) بدون موسيقى أو ضجيج خلفية.
          يتطلب موافقة صاحب الصوت.
        </div>
      </SettingsSection>

      <SettingsSection title="🔧 ضبط التركيب الصوتي (TTS)">
        <div className="mb-5">
          <label className="block text-sm mb-2 arabic" style={{ color: 'var(--text-secondary)' }}>
            سرعة الكلام: <span style={{ color: 'var(--accent)' }}>{voiceSpeed}×</span>
          </label>
          <input
            type="range"
            min="0.7"
            max="1.5"
            step="0.05"
            value={voiceSpeed}
            onChange={e => setVoiceSpeed(e.target.value)}
            className="w-full accent-indigo-500"
          />
          <div className="flex justify-between text-xs mt-1 arabic" style={{ color: 'var(--text-muted)' }}>
            <span>بطيء 0.7×</span>
            <span>طبيعي 1.0×</span>
            <span>سريع 1.5×</span>
          </div>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <Toggle
            checked={emotionBlend}
            onChange={setEmotionBlend}
            label="تعبيرات صوتية (Emotion Blending)"
            description="يضيف نبرة طبيعية للتعليق الصوتي"
          />
          <Toggle
            checked={silenceTrim}
            onChange={setSilenceTrim}
            label="حذف الصمت التلقائي"
            description="يزيل فترات الصمت الزائدة بين الجمل"
          />
        </div>
      </SettingsSection>
    </>
  )
}

// ─── System Settings ──────────────────────────────────────────────────────────
function SystemSettings() {
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
  const [comfyUrl, setComfyUrl] = useState('http://localhost:8188')
  const [ttsUrl, setTtsUrl] = useState('http://localhost:8020')
  const [outputPath, setOutputPath] = useState('/home/user/ai-studio/output')
  const [maxConcurrent, setMaxConcurrent] = useState('2')
  const [autoCleanup, setAutoCleanup] = useState(true)
  const [gpuAccel, setGpuAccel] = useState(true)

  const services = [
    { name: 'Ollama (Qwen2.5-14B)', url: ollamaUrl, connected: true, icon: Cpu },
    { name: 'ComfyUI (SDXL)', url: comfyUrl, connected: true, icon: Globe },
    { name: 'Coqui TTS', url: ttsUrl, connected: false, icon: Volume2 },
  ]

  return (
    <>
      <SettingsSection title="🔌 حالة الخدمات المحلية">
        <div className="space-y-3">
          {services.map(service => {
            const Icon = service.icon
            return (
              <div
                key={service.name}
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ background: 'var(--bg-hover)' }}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} style={{ color: service.connected ? 'var(--success)' : 'var(--text-muted)' }} />
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {service.name}
                    </p>
                    <p
                      className="text-xs font-mono"
                      style={{ color: 'var(--text-muted)' }}
                      dir="ltr"
                    >
                      {service.url}
                    </p>
                  </div>
                </div>
                <StatusBadge connected={service.connected} />
              </div>
            )
          })}
        </div>
      </SettingsSection>

      <SettingsSection title="⚙️ إعدادات الخوادم المحلية">
        <InputField
          label="Ollama API URL"
          value={ollamaUrl}
          onChange={setOllamaUrl}
          placeholder="http://localhost:11434"
          hint="خادم Ollama المحلي (Qwen2.5-14B)"
        />
        <InputField
          label="ComfyUI URL"
          value={comfyUrl}
          onChange={setComfyUrl}
          placeholder="http://localhost:8188"
          hint="خادم توليد الصور (SDXL)"
        />
        <InputField
          label="TTS Server URL"
          value={ttsUrl}
          onChange={setTtsUrl}
          placeholder="http://localhost:8020"
          hint="خادم Coqui XTTS v2"
        />
      </SettingsSection>

      <SettingsSection title="💾 التخزين والأداء">
        <InputField
          label="مجلد الإخراج"
          value={outputPath}
          onChange={setOutputPath}
          placeholder="/home/user/output"
          hint="مكان حفظ الفيديوهات المنتجة"
        />

        <div className="mb-5">
          <label className="block text-sm mb-1.5 arabic" style={{ color: 'var(--text-secondary)' }}>
            مهام متزامنة (Max Concurrent Jobs)
          </label>
          <select
            value={maxConcurrent}
            onChange={e => setMaxConcurrent(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg text-sm border outline-none"
            style={{
              background: 'var(--bg-primary)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="1">1 مهمة</option>
            <option value="2">2 مهام (موصى به)</option>
            <option value="3">3 مهام</option>
          </select>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <Toggle
            checked={gpuAccel}
            onChange={setGpuAccel}
            label="تسريع GPU (RTX 5060)"
            description="CUDA acceleration لجميع العمليات"
          />
          <Toggle
            checked={autoCleanup}
            onChange={setAutoCleanup}
            label="تنظيف الملفات المؤقتة تلقائياً"
            description="حذف ملفات الوسيط بعد إنتاج الفيديو"
          />
        </div>

        <div
          className="mt-4 p-3 rounded-lg flex items-center gap-2"
          style={{ background: 'var(--bg-hover)' }}
        >
          <HardDrive size={14} style={{ color: 'var(--text-muted)' }} />
          <span className="text-xs arabic" style={{ color: 'var(--text-muted)' }}>
            المساحة المستخدمة:{' '}
            <span style={{ color: 'var(--text-primary)' }}>47.3 GB</span>
            {' '}/ 500 GB متاح
          </span>
        </div>
      </SettingsSection>
    </>
  )
}

// ─── Security Settings ────────────────────────────────────────────────────────
function SecuritySettings() {
  const [manualApproval, setManualApproval] = useState(true)
  const [logActivity, setLogActivity] = useState(true)
  const [webhookUrl, setWebhookUrl] = useState('')

  return (
    <>
      <SettingsSection title="🛡️ قواعد النشر والأمان">
        <div
          className="p-4 rounded-lg mb-5"
          style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Shield size={16} style={{ color: '#f59e0b' }} />
            <span className="text-sm font-semibold arabic" style={{ color: '#f59e0b' }}>
              قواعد إلزامية غير قابلة للتغيير
            </span>
          </div>
          <ul className="space-y-1.5">
            {[
              'جميع الفيديوهات تُرفع على يوتيوب كـ "خاص" فقط',
              'لا يتم نشر أي فيديو بشكل عام دون موافقتك اليدوية',
              'لا يتم استخدام أي API مدفوع دون إذنك',
              'استنساخ الصوت يتطلب إذناً صريحاً من صاحب الصوت',
            ].map((rule, i) => (
              <li key={i} className="flex items-center gap-2 text-xs arabic" style={{ color: 'var(--text-secondary)' }}>
                <CheckCircle size={12} style={{ color: 'var(--success)', flexShrink: 0 }} />
                {rule}
              </li>
            ))}
          </ul>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <Toggle
            checked={manualApproval}
            onChange={() => {}}
            label="الموافقة اليدوية على النشر"
            description="هذا الإعداد مقفل — لا يمكن تعطيله"
          />
          <Toggle
            checked={logActivity}
            onChange={setLogActivity}
            label="تسجيل جميع العمليات"
            description="حفظ سجل كامل لكل الأنشطة"
          />
        </div>
      </SettingsSection>

      <SettingsSection title="🔔 الإشعارات">
        <InputField
          label="Webhook URL (اختياري)"
          value={webhookUrl}
          onChange={setWebhookUrl}
          placeholder="https://hooks.slack.com/..."
          hint="استلام إشعار عبر Slack أو Discord عند جاهزية فيديو للمراجعة"
        />

        <div
          className="p-3 rounded-lg flex items-center gap-2 mt-2"
          style={{ background: 'var(--bg-hover)' }}
        >
          <Bell size={14} style={{ color: 'var(--accent)' }} />
          <span className="text-xs arabic" style={{ color: 'var(--text-secondary)' }}>
            إشعارات لوحة التحكم مفعّلة دائماً عند كل فيديو جاهز للمراجعة
          </span>
        </div>
      </SettingsSection>

      <SettingsSection title="🗑️ إدارة البيانات">
        <div className="space-y-3">
          <button
            className="w-full flex items-center justify-between p-3 rounded-lg border transition-colors"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-hover)' }}
          >
            <span className="text-sm arabic" style={{ color: 'var(--text-secondary)' }}>
              حذف جميع المهام الفاشلة
            </span>
            <Trash2 size={14} style={{ color: 'var(--error)' }} />
          </button>
          <button
            className="w-full flex items-center justify-between p-3 rounded-lg border transition-colors"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-hover)' }}
          >
            <span className="text-sm arabic" style={{ color: 'var(--text-secondary)' }}>
              تصدير سجل النشاط (JSON)
            </span>
            <HardDrive size={14} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
      </SettingsSection>
    </>
  )
}

// ─── Main SettingsPage ────────────────────────────────────────────────────────
export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('youtube')
  const [saved, setSaved] = useState(false)

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'youtube', label: 'يوتيوب', icon: Youtube },
    { id: 'voice', label: 'الصوت', icon: Mic },
    { id: 'system', label: 'النظام', icon: Server },
    { id: 'security', label: 'الأمان', icon: Shield },
  ]

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold arabic" style={{ color: 'var(--text-primary)' }}>
            الإعدادات
          </h1>
          <p className="text-sm arabic mt-1" style={{ color: 'var(--text-muted)' }}>
            ضبط النظام ومفاتيح الاتصال
          </p>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all arabic"
          style={{
            background: saved ? 'var(--success)' : 'var(--accent)',
            color: 'white',
            boxShadow: saved ? '0 0 12px rgba(16,185,129,0.4)' : '0 0 12px rgba(99,102,241,0.4)',
          }}
        >
          {saved ? <CheckCircle size={16} /> : <Save size={16} />}
          {saved ? 'تم الحفظ!' : 'حفظ التغييرات'}
        </button>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl mb-6"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
      >
        {tabs.map(tab => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all arabic"
              style={{
                background: isActive ? 'var(--accent)' : 'transparent',
                color: isActive ? 'white' : 'var(--text-muted)',
              }}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Content */}
      {activeTab === 'youtube' && <YouTubeSettings />}
      {activeTab === 'voice' && <VoiceSettings />}
      {activeTab === 'system' && <SystemSettings />}
      {activeTab === 'security' && <SecuritySettings />}
    </div>
  )
}
