'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function ShopImportPage() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Record<string, unknown>[] | null>(null)
  const [count, setCount] = useState(0)
  const [issues, setIssues] = useState<{ row: number; message: string }[]>([])
  const [result, setResult] = useState<string>('')
  const [busy, setBusy] = useState(false)

  async function run(dryRun: boolean) {
    if (!file) return
    setBusy(true)
    setResult('')
    const body = new FormData()
    body.append('file', file)
    if (dryRun) body.append('dryRun', '1')
    const res = await fetch('/api/admin/shop/import', { method: 'POST', body })
    const data = await res.json()
    setBusy(false)
    if (!res.ok) {
      setIssues(data.issues || [])
      setResult(data.error || 'Import failed')
      return
    }
    if (dryRun) {
      setPreview(data.preview || [])
      setCount(data.count || 0)
      setIssues(data.issues || [])
      return
    }
    setResult(`Created ${data.created}, updated ${data.updated}`)
    setIssues(data.issues || [])
  }

  return (
    <div className="mx-auto max-w-4xl p-6 lg:p-8">
      <p className="text-sm text-slate-500">
        <Link href="/admin/c/shopproducts" className="hover:text-[#C1121F]">Shop products</Link>
        <span className="mx-2">/</span>
        Import
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Import products</h1>
      <p className="mt-2 text-sm text-slate-500">
        CSV or Excel. Rows upsert by <strong>SKU</strong>. Download the template, fill prices as numbers (1850 not “Rs 1,850”).
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a
          href="/api/admin/shop/import"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Download CSV template
        </a>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null)
            setPreview(null)
            setResult('')
          }}
        />
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => run(true)}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
        >
          Preview
        </button>
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => run(false)}
          className="rounded-lg bg-[#C1121F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#A30F19] disabled:opacity-50"
        >
          Import
        </button>
      </div>
      {result ? <p className="mt-4 text-sm font-medium text-emerald-700">{result}</p> : null}
      {issues.length > 0 && (
        <ul className="mt-4 list-disc pl-5 text-sm text-[#C1121F]">
          {issues.map((i, idx) => (
            <li key={idx}>{i.row ? `Row ${i.row}: ` : ''}{i.message}</li>
          ))}
        </ul>
      )}
      {preview && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <p className="border-b border-slate-100 px-4 py-2 text-sm text-slate-500">{count} valid rows (showing first {preview.length})</p>
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">NPR</th>
                <th className="px-3 py-2">Stock</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((row) => (
                <tr key={String(row.sku)} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-mono text-xs">{String(row.sku)}</td>
                  <td className="px-3 py-2">{String(row.name)}</td>
                  <td className="px-3 py-2">{String(row.category)}</td>
                  <td className="px-3 py-2 text-[#C1121F]">{String(row.priceNpr)}</td>
                  <td className="px-3 py-2">{String(row.stock)}</td>
                  <td className="px-3 py-2">{String(row.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
