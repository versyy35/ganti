import { useCallback, useEffect, useState } from 'react'
import { useCoverBoard, type BoardPost } from '../hooks/useCoverBoard'
import { ApprovalCard } from './ApprovalCard'
import { buildPayrollRows, toCsv, downloadCsv } from '../lib/payroll'

export function ManagerDashboard({ orgId, managerId }: { orgId: string; managerId: string }) {
  const { posts, loading, errorMsg, refetch } = useCoverBoard(orgId)
  const [approvedCount, setApprovedCount] = useState(0)
  const [exportMonth, setExportMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [exporting, setExporting] = useState(false)
  const [exportMsg, setExportMsg] = useState<string | null>(null)

  const loadApprovedCount = useCallback(() => {
    // count approved posts via audit log (payload->>'post' matches) — simplest: count approved posts in swap table
    import('../lib/supabase').then(({ supabase }) =>
      supabase
        .from('audit_log')
        .select('id', { count: 'exact', head: true })
        .eq('org_id', orgId)
        .eq('action', 'approve')
        .then(({ count }) => setApprovedCount(count ?? 0)),
    )
  }, [orgId])

  useEffect(() => {
    loadApprovedCount()
  }, [loadApprovedCount])

  async function doExport() {
    setExporting(true)
    setExportMsg(null)
    try {
      const rows = await buildPayrollRows(orgId, exportMonth)
      if (rows.length === 0) {
        setExportMsg('No approved swaps in that month.')
      } else {
        downloadCsv(toCsv(rows), exportMonth)
        setExportMsg(`Exported ${rows.length} row(s).`)
      }
    } catch (e) {
      setExportMsg(e instanceof Error ? e.message : String(e))
    }
    setExporting(false)
  }

  const pending = posts.filter((p) => p.status === 'locked')

  return (
    <div>
      <div className="mt-4 rounded-xl bg-slate-900 border border-slate-800 p-4">
        <div className="text-sm text-slate-400">Swaps approved</div>
        <div className="text-3xl font-bold mt-1">{approvedCount}</div>
      </div>

      <div className="mt-3 rounded-xl bg-slate-900 border border-slate-800 p-4">
        <div className="text-sm font-semibold">Payroll CSV export</div>
        <div className="mt-2 flex gap-2 items-center">
          <input
            type="month"
            value={exportMonth}
            onChange={(e) => setExportMonth(e.target.value)}
            className="rounded-lg bg-slate-950 border border-slate-800 p-2 text-sm"
          />
          <button
            onClick={doExport}
            disabled={exporting}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
          >
            {exporting ? '…' : 'Export CSV'}
          </button>
        </div>
        {exportMsg && <p className="mt-2 text-xs text-slate-400">{exportMsg}</p>}
      </div>

      <h2 className="mt-6 mb-2 text-sm font-semibold text-slate-400 uppercase tracking-wide">
        Pending approvals ({pending.length})
      </h2>
      {loading ? (
        <p className="text-slate-500 text-sm">Loading…</p>
      ) : errorMsg ? (
        <p className="text-red-400 text-sm">Board error: {errorMsg}</p>
      ) : pending.length === 0 ? (
        <p className="text-slate-500 text-sm">Nothing waiting for approval.</p>
      ) : (
        <div className="space-y-3">
          {pending.map((p: BoardPost) => (
            <ApprovalCard key={p.id} post={p} managerId={managerId} onDone={() => { refetch(); loadApprovedCount() }} />
          ))}
        </div>
      )}
    </div>
  )
}