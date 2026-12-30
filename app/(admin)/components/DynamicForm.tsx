'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { CollectionConfig, FieldDef } from '@/lib/admin-collections'
import { ImageField, ImagesField, FileField } from './Uploader'
import RichTextEditor from './RichTextEditor'
import SeoPanel from './SeoPanel'
import OrderItemsEditor from './OrderItemsEditor'
import { portableTextToHtml } from '@/lib/portable-text'
import { adminInput } from './ui'
import { humanizeSku, slugifyShop } from '@/lib/shop/constants'

type AnyObj = Record<string, unknown>

function toDatetimeLocal(v: unknown): string {
  if (!v) return ''
  const d = new Date(v as string)
  if (isNaN(d.getTime())) return ''
  const off = d.getTimezoneOffset()
  const local = new Date(d.getTime() - off * 60000)
  return local.toISOString().slice(0, 16)
}

function toDateInput(v: unknown): string {
  if (!v) return ''
  const d = new Date(v as string)
  if (isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

export default function DynamicForm({
  config,
  initial,
  mode,
}: {
  config: CollectionConfig
  initial: AnyObj
  mode: 'new' | 'edit'
}) {
  const router = useRouter()
  const [data, setData] = useState<AnyObj>(initial || {})
  const [saving, setSaving] = useState(false)
  const [uploads, setUploads] = useState(0)
  const [error, setError] = useState('')
  const onUploadBusy = (busy: boolean) => setUploads((n) => Math.max(0, n + (busy ? 1 : -1)))

  function set(name: string, value: unknown) {
    setData((d) => {
      const next: AnyObj = { ...d, [name]: value }
      if (config.slug === 'shopproducts') {
        if (name === 'name') {
          const prevAuto = slugifyShop(String(d.name || ''))
          if (!d.slug || d.slug === prevAuto) next.slug = slugifyShop(String(value || ''))
        }
        if (name === 'sku' && !String(d.name || '').trim()) {
          const autoName = humanizeSku(String(value || ''))
          if (autoName) {
            next.name = autoName
            const prevAuto = slugifyShop(String(d.name || ''))
            if (!d.slug || d.slug === prevAuto) next.slug = slugifyShop(autoName)
          }
        }
      }
      return next
    })
  }
  function setNested(parent: string, name: string, value: unknown) {
    setData((d) => ({ ...d, [parent]: { ...((d[parent] as AnyObj) || {}), [name]: value } }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (uploads > 0) return
    setSaving(true)
    setError('')
    try {
      const url =
        mode === 'new'
          ? `/api/admin/collections/${config.slug}`
          : config.singleton
          ? `/api/admin/collections/${config.slug}`
          : `/api/admin/collections/${config.slug}/${initial._id}`
      const method = mode === 'new' ? 'POST' : 'PATCH'
      // Singleton always PATCH-able via id
      const finalUrl =
        config.singleton && initial._id
          ? `/api/admin/collections/${config.slug}/${initial._id}`
          : url
      const res = await fetch(finalUrl, {
        method: config.singleton ? 'PATCH' : method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || 'Save failed')
      }
      if (config.singleton) {
        setSaving(false)
        router.refresh()
        return
      }
      router.push(`/admin/c/${config.slug}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
      setSaving(false)
    }
  }

  function renderField(f: FieldDef, parent?: string) {
    const rawVal = parent ? ((data[parent] as AnyObj) || {})[f.name] : data[f.name]
    const change = (v: unknown) => (parent ? setNested(parent, f.name, v) : set(f.name, v))

    const inputCls = adminInput

    switch (f.type) {
      case 'text':
      case 'readonly':
        return (
          <input
            type="text"
            value={(rawVal as string) || ''}
            onChange={(e) => change(e.target.value)}
            placeholder={f.placeholder}
            readOnly={f.type === 'readonly'}
            className={inputCls}
          />
        )
      case 'textarea':
        return (
          <textarea
            rows={3}
            value={(rawVal as string) || ''}
            onChange={(e) => change(e.target.value)}
            placeholder={f.placeholder}
            className={inputCls}
          />
        )
      case 'richtext': {
        const editorValue =
          typeof rawVal === 'string'
            ? rawVal
            : Array.isArray(rawVal)
            ? portableTextToHtml(rawVal)
            : ''
        return (
          <RichTextEditor
            value={editorValue}
            onChange={(html) => change(html)}
          />
        )
      }
      case 'number':
        return (
          <input
            type="number"
            value={rawVal === 0 || rawVal ? (rawVal as number) : ''}
            onChange={(e) => change(e.target.value === '' ? undefined : Number(e.target.value))}
            className={inputCls}
          />
        )
      case 'boolean':
        return (
          <button
            type="button"
            onClick={() => change(!rawVal)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${rawVal ? 'bg-[#C1121F]' : 'bg-slate-300'}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${rawVal ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        )
      case 'select':
        return (
          <select value={(rawVal as string) || ''} onChange={(e) => change(e.target.value)} className={inputCls}>
            <option value="">— Select —</option>
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        )
      case 'date':
        return <input type="date" value={toDateInput(rawVal)} onChange={(e) => change(e.target.value ? new Date(e.target.value).toISOString() : undefined)} className={inputCls} />
      case 'datetime':
        return <input type="datetime-local" value={toDatetimeLocal(rawVal)} onChange={(e) => change(e.target.value ? new Date(e.target.value).toISOString() : undefined)} className={inputCls} />
      case 'image':
        return <ImageField value={rawVal as never} onBusy={onUploadBusy} onChange={(v) => change(v === undefined ? null : v)} />
      case 'images':
        return <ImagesField value={(rawVal as never) || []} onBusy={onUploadBusy} onChange={(v) => change(v)} />
      case 'file':
        return <FileField value={rawVal as never} accept={f.fileAccept} onChange={(v) => change(v)} />
      case 'tags':
        return <TagsInput value={(rawVal as string[]) || []} onChange={(v) => change(v)} />
      case 'seo':
        return (
          <SeoPanel
            data={data}
            onChange={(name, value) => set(name, value)}
            pathPrefix={config.slug === 'shopproducts' ? '/shop/' : '/blog/'}
          />
        )
      case 'order_items':
        return (
          <OrderItemsEditor
            orderData={data}
            onPatch={(patch) => {
              setData((d) => ({
                ...d,
                ...patch,
              }))
            }}
          />
        )
      case 'group':
        if (f.object) {
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              {f.fields?.map((sf) => (
                <div key={sf.name} className={sf.type === 'image' ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs text-slate-500 mb-1">{sf.label}</label>
                  {renderField(sf, f.name)}
                </div>
              ))}
            </div>
          )
        }
        return <RepeatableGroup field={f} value={(rawVal as AnyObj[]) || []} onChange={(v) => change(v)} />
      default:
        return null
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        {config.fields.map((f) => (
          <div key={f.name} className={f.fullWidth || f.type === 'group' || f.type === 'images' || f.type === 'richtext' || f.type === 'seo' || f.type === 'order_items' ? 'md:col-span-2' : ''}>
            {f.type !== 'seo' && f.type !== 'order_items' && (
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {f.label}
                {f.required && <span className="text-[#C1121F]"> *</span>}
              </label>
            )}
            {renderField(f)}
            {f.type !== 'seo' && f.type !== 'order_items' && f.help && <p className="text-slate-500 text-xs mt-1">{f.help}</p>}
          </div>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex items-center gap-3 pt-2 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving || uploads > 0}
          className="bg-[#C1121F] hover:bg-[#a00f1a] text-white font-semibold px-5 py-2.5 rounded-lg transition-colors disabled:opacity-60"
        >
          {uploads > 0 ? 'Uploading image…' : saving ? 'Saving…' : config.singleton ? 'Save changes' : mode === 'new' ? 'Create' : 'Save changes'}
        </button>
        {!config.singleton && (
          <button type="button" onClick={() => router.push(`/admin/c/${config.slug}`)} className="text-slate-500 hover:text-slate-900 px-4 py-2.5 text-sm">
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

function TagsInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [input, setInput] = useState('')
  return (
    <div className="bg-white border border-slate-300 rounded-lg px-2 py-2 flex flex-wrap gap-2">
      {value.map((t, i) => (
        <span key={i} className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 text-xs px-2 py-1 rounded-md">
          {t}
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600">×</button>
        </span>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
            e.preventDefault()
            onChange([...value, input.trim()])
            setInput('')
          } else if (e.key === 'Backspace' && !input && value.length) {
            onChange(value.slice(0, -1))
          }
        }}
        placeholder="Type and press Enter"
        className="flex-1 min-w-[120px] bg-transparent text-slate-900 text-sm focus:outline-none px-1"
      />
    </div>
  )
}

function RepeatableGroup({ field, value, onChange }: { field: FieldDef; value: AnyObj[]; onChange: (v: AnyObj[]) => void }) {
  const inputCls = adminInput
  return (
    <div className="space-y-3">
      {value.map((row, i) => (
        <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            {field.fields?.map((sf) => (
              <div key={sf.name}>
                <label className="block text-xs text-slate-500 mb-1">{sf.label}</label>
                <input
                  type="text"
                  value={(row[sf.name] as string) || ''}
                  onChange={(e) => {
                    const next = [...value]
                    next[i] = { ...next[i], [sf.name]: e.target.value }
                    onChange(next)
                  }}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-red-600 hover:text-red-700 mt-6 text-lg">×</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, {}])} className="text-sm text-[#C1121F] hover:underline">
        + Add {field.label.toLowerCase()}
      </button>
    </div>
  )
}
