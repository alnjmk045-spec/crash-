'use client';

import { useCallback, useEffect, useState } from 'react';
import { ConfirmButton } from '@/components/ConfirmButton';
import { AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Preset = { id: string; label: string; model: string; baseUrl: string; keyHint: string };

type Config = {
  provider: string;
  model: string;
  baseUrl: string;
  label: string;
  configured: boolean;
  source: 'database' | 'env' | 'none';
  keyPreview: string;
  presets: Preset[];
};

type TestResult = {
  ok: boolean;
  configured: boolean;
  provider?: string;
  model?: string;
  ms?: number;
  reply?: string;
  error?: string;
};

const PROVIDER_AR: Record<string, string> = {
  openai: 'OpenAI',
  groq: 'Groq (سريع ومجاني)',
  openrouter: 'OpenRouter',
  deepseek: 'DeepSeek',
  together: 'Together AI',
  gemini: 'Google Gemini',
  custom: 'مزوّد مخصّص (OpenAI-compatible)'
};

export default function AdminAi() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [provider, setProvider] = useState('gemini');
  const [model, setModel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api<Config>('/api/admin/ai-config')
      .then((r) => {
        setCfg(r);
        setProvider(r.provider);
        setModel(r.model);
        setBaseUrl(r.baseUrl);
        setApiKey('');
      })
      .catch((e) =>
        setError(e instanceof ApiClientError ? e.message : 'تعذّر تحميل إعدادات الذكاء الاصطناعي')
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const preset = cfg?.presets.find((p) => p.id === provider);

  function pickProvider(id: string) {
    setProvider(id);
    const p = cfg?.presets.find((x) => x.id === id);
    if (p) {
      setModel(p.model);
      setBaseUrl(p.baseUrl);
    }
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    setTest(null);
    try {
      const r = await api<Config & { saved: boolean }>('/api/admin/ai-config', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          model: model.trim() || undefined,
          baseUrl: baseUrl.trim() || undefined,
          apiKey: apiKey.trim() || undefined
        })
      });
      setCfg(r);
      setApiKey('');
      setMsg('تم الحفظ ✅ — المساعد سيستخدم الإعداد الجديد فورًا بدون إعادة نشر.');
    } catch (e) {
      setMsg(e instanceof ApiClientError ? `فشل الحفظ: ${e.message}` : 'فشل الحفظ');
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      const r = await api<TestResult>('/api/admin/ai-config', { method: 'PUT' });
      setTest(r);
    } catch (e) {
      setTest({ ok: false, configured: true, error: e instanceof ApiClientError ? e.message : 'فشل الاختبار' });
    } finally {
      setTesting(false);
    }
  }

  async function clearKey() {
    setSaving(true);
    try {
      await api('/api/admin/ai-config', {
        method: 'POST',
        body: JSON.stringify({ provider, clearKey: true })
      });
      setMsg('تم حذف المفتاح.');
      load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الحذف');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminHeading
        title="Fortress AI"
        subtitle="محرك المساعد الذكي — المزوّد والموديل والمفتاح، مع اختبار اتصال حقيقي"
        action={
          cfg ? (
            <Badge tone={cfg.configured ? 'green' : 'red'}>
              {cfg.configured ? `متصل · ${cfg.label}` : 'غير متصل'}
            </Badge>
          ) : null
        }
      />

      <State loading={loading} error={error} />

      {cfg && (
        <>
          <Panel>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="الحالة">
                <span className={cfg.configured ? 'text-jade-300' : 'text-ruby-300'}>
                  {cfg.configured ? 'مفتاح محفوظ' : 'لا يوجد مفتاح'}
                </span>
              </Field>
              <Field label="المزوّد">{cfg.label}</Field>
              <Field label="الموديل">
                <code className="text-gold-200">{cfg.model}</code>
              </Field>
              <Field label="مصدر المفتاح">
                {cfg.source === 'database' ? 'قاعدة البيانات' : cfg.source === 'env' ? 'متغيّر بيئة' : '—'}
              </Field>
            </div>
            {cfg.keyPreview && (
              <p className="mt-3 text-xs text-ink-300">
                المفتاح الحالي: <code className="text-gold-300">{cfg.keyPreview}</code>
              </p>
            )}
          </Panel>

          <Panel>
            <h3 className="mb-4 text-sm font-bold text-gold-200">الإعداد</h3>

            <label className="mb-1 block text-xs text-ink-300">المزوّد</label>
            <select
              value={provider}
              onChange={(e) => pickProvider(e.target.value)}
              className="mb-4 w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/60"
            >
              {cfg.presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {PROVIDER_AR[p.id] ?? p.label}
                </option>
              ))}
              <option value="custom">{PROVIDER_AR.custom}</option>
            </select>

            <label className="mb-1 block text-xs text-ink-300">الموديل</label>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={preset?.model ?? 'gpt-4o-mini'}
              className="mb-4 w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/60"
            />

            <label className="mb-1 block text-xs text-ink-300">Base URL</label>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={preset?.baseUrl ?? 'https://api.openai.com/v1'}
              className="mb-4 w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/60"
            />

            <label className="mb-1 block text-xs text-ink-300">
              مفتاح API {cfg.configured && <span className="text-ink-400">(اتركه فارغًا للإبقاء على الحالي)</span>}
            </label>
            <input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              type="password"
              autoComplete="off"
              placeholder={preset?.keyHint ?? 'المفتاح'}
              className="mb-4 w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/60"
            />

            <div className="flex flex-wrap gap-2">
              <button onClick={save} disabled={saving} className="btn-luxe px-4 py-2 text-sm">
                {saving ? 'جارٍ الحفظ…' : 'حفظ الإعداد'}
              </button>
              <button onClick={runTest} disabled={testing} className="btn-outline px-4 py-2 text-sm">
                {testing ? 'جارٍ الاختبار…' : 'اختبار الاتصال'}
              </button>
              {cfg.configured && (
                <ConfirmButton
                  className="btn-outline px-4 py-2 text-sm text-ruby-300"
                  label="حذف المفتاح"
                  question="حذف المفتاح المحفوظ؟ سيعود المساعد للمحرك الاحتياطي."
                  onConfirm={clearKey}
                  disabled={saving}
                />
              )}
            </div>

            {msg && <p className="mt-3 text-sm text-gold-200">{msg}</p>}
          </Panel>

          {test && (
            <Panel>
              <h3 className="mb-3 text-sm font-bold text-gold-200">نتيجة الاختبار</h3>
              {test.ok ? (
                <div className="space-y-1 text-sm">
                  <p className="text-jade-300">✅ الاتصال ناجح</p>
                  <p className="text-ink-200">
                    المزوّد: {test.provider} · الموديل: <code className="text-gold-200">{test.model}</code> ·{' '}
                    {test.ms}ms
                  </p>
                  <p className="text-ink-300">
                    رد الموديل: <span className="text-white">{test.reply}</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-1 text-sm">
                  <p className="text-ruby-300">❌ فشل الاختبار</p>
                  <p className="text-ink-300">{test.error}</p>
                </div>
              )}
            </Panel>
          )}

          <Panel>
            <h3 className="mb-2 text-sm font-bold text-gold-200">ملاحظات</h3>
            <ul className="space-y-1 text-xs leading-relaxed text-ink-300">
              <li>• المفتاح يُخزَّن في قاعدة البيانات ويُعرض مقنّعًا فقط — لا يظهر أبدًا في المتصفح.</li>
              <li>• التغيير يسري خلال ٣٠ ثانية كحد أقصى، أو فورًا بعد الحفظ من هذه الصفحة.</li>
              <li>• إذا فشل الاختبار، جرّب مزوّدًا آخر: Groq مجاني وسريع، Gemini يعمل بموديل gemini-3.5-flash.</li>
              <li>• عند غياب المفتاح يعمل المساعد بالمحرك الاحتياطي (ردود عربية مبنية على بيانات المنصة).</li>
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
      <p className="mb-1 text-[11px] uppercase tracking-wider text-ink-400">{label}</p>
      <p className="text-sm text-white">{children}</p>
    </div>
  );
}
