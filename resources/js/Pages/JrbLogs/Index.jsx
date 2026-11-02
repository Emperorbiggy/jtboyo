import React, { useState } from 'react'
import { Head, Link, router } from '@inertiajs/react'
import { FaSearch, FaChevronDown, FaChevronRight, FaCopy, FaCheck, FaKey, FaUser } from 'react-icons/fa'
import DashboardLayout from '@/Layouts/DashboardLayout'
import PageHeader from '@/Components/Jrb/PageHeader'

/** Pretty-print JSON; anything else (HTML error pages, plain text) as-is. */
function pretty(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw !== 'string') return JSON.stringify(raw, null, 2)
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

/** Did JRB report a failure, by HTTP status or in the body? */
function failed(log) {
  if (!log.http_status || log.http_status >= 300) return true
  return /"success"\s*:\s*false/.test(log.response ?? '')
}

function bodyMessage(raw) {
  try {
    const body = JSON.parse(raw)
    return body?.message ?? body?.errorMsg ?? body?.title ?? null
  } catch {
    return null
  }
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-gray-400 hover:bg-white/10 hover:text-white"
    >
      {copied ? <FaCheck /> : <FaCopy />} {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function CodeBox({ title, text }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-md bg-slate-900">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</span>
        {text && <CopyButton text={text} />}
      </div>
      <pre className="max-h-96 overflow-auto p-3 font-mono text-xs leading-relaxed text-emerald-200">{text ?? '—'}</pre>
    </div>
  )
}

function LogRow({ log }) {
  const [open, setOpen] = useState(false)
  const bad = failed(log)
  const message = log.error ?? bodyMessage(log.response)

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-gray-50"
      >
        {open ? <FaChevronDown className="mt-1 shrink-0 text-xs text-gray-400" /> : <FaChevronRight className="mt-1 shrink-0 text-xs text-gray-400" />}
        <span
          className={`mt-0.5 w-12 shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-xs font-semibold ${
            bad ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-800'
          }`}
        >
          {log.http_status ?? 'ERR'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-gray-900">{log.label}</span>
          {message && <span className="block truncate text-xs text-gray-500">{message}</span>}
        </span>
        <span className="hidden shrink-0 text-right text-xs text-gray-500 sm:block">
          <span className="flex items-center justify-end gap-1">
            {log.auth_app ? <FaKey className="text-[10px]" /> : <FaUser className="text-[10px]" />}
            {log.auth_app?.app_name ?? log.user?.name ?? '—'}
          </span>
          <span className="block">{new Date(log.created_at).toLocaleString()}</span>
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-gray-100 bg-gray-50 px-4 py-4">
          <dl className="grid gap-x-6 gap-y-1 text-xs text-gray-600 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="inline font-semibold">Endpoint: </dt><dd className="inline font-mono">{log.method} {log.endpoint}</dd></div>
            <div><dt className="inline font-semibold">Time taken: </dt><dd className="inline">{log.duration_ms ?? '—'} ms</dd></div>
            <div><dt className="inline font-semibold">By: </dt><dd className="inline">{log.auth_app ? `API key · ${log.auth_app.app_name}` : log.user?.name ?? '—'}</dd></div>
            <div><dt className="inline font-semibold">IP: </dt><dd className="inline font-mono">{log.ip ?? '—'}</dd></div>
          </dl>
          {log.error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              JRB did not answer: {log.error}
            </div>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            <CodeBox title="Sent to JRB" text={pretty(log.request)} />
            <CodeBox title={`JRB response${log.http_status ? ` · HTTP ${log.http_status}` : ''}`} text={pretty(log.response)} />
          </div>
        </div>
      )}
    </li>
  )
}

export default function JrbLogsIndex({ logs, filters }) {
  const [search, setSearch] = useState(filters.search ?? '')

  const apply = (changes) =>
    router.get(route('jrb-logs.index'), { ...filters, search, ...changes }, { preserveState: true, preserveScroll: true, replace: true })

  const select = (name, options) => (
    <select
      value={filters[name] ?? ''}
      onChange={(e) => apply({ [name]: e.target.value || undefined })}
      className="rounded-md border-gray-300 text-sm focus:border-[#0E7F1B] focus:ring-[#0E7F1B]"
    >
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <Head title="JRB Activity Log" />
      <DashboardLayout>
        <PageHeader title="JRB Activity Log" section="Administration" />
        <p className="-mt-3 mb-5 text-sm text-gray-600">
          Every registration, resolve and verification sent to JRB, and any failed lookup, with JRB’s response exactly as it
          arrived. Kept for 90 days.
        </p>

        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              apply({})
            }}
            className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-3"
          >
            <div className="relative min-w-[14rem] flex-1">
              <FaSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search NIN, RC number, Tax ID, message…"
                className="w-full rounded-md border-gray-300 pl-8 text-sm focus:border-[#0E7F1B] focus:ring-[#0E7F1B]"
              />
            </div>
            {select('outcome', [['', 'All outcomes'], ['ok', 'Successful'], ['failed', 'Failed']])}
            {select('source', [['', 'Console and API'], ['console', 'Console only'], ['api', 'Partner API only']])}
            <button type="submit" className="rounded-md bg-[#0E7F1B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b6a16]">
              Search
            </button>
          </form>

          <ul className="divide-y divide-gray-100">
            {logs.data.map((log) => (
              <LogRow key={log.id} log={log} />
            ))}
            {logs.data.length === 0 && <li className="px-4 py-12 text-center text-sm text-gray-500">No JRB calls match.</li>}
          </ul>

          {logs.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-sm">
              <span className="text-gray-500">
                {logs.from}–{logs.to} of {logs.total}
              </span>
              <div className="flex gap-2">
                {logs.prev_page_url && (
                  <Link href={logs.prev_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50">
                    Newer
                  </Link>
                )}
                {logs.next_page_url && (
                  <Link href={logs.next_page_url} preserveScroll className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50">
                    Older
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    </>
  )
}
