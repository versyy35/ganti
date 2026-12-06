import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCoverBoard, type BoardPost } from '../hooks/useCoverBoard'
import { ApprovalCard } from './ApprovalCard'

export function ManagerDashboard({ orgId, managerId }: { orgId: string; managerId: string }) {
  const { posts, loading, errorMsg, refetch } = useCoverBoard(orgId)
  const [totals, setTotals] = useState({ approved: 0, cost: 0 })

  const loadTotals = useCallback(() => {
    supabase
      .from('audit_log')
      .select('action, payload')
      .eq('org_id', orgId)
      .in('action', ['approve'])
      .then(({ data }) => {
        // simple headline: count of approvals this month (cost comes later with ledger)
        setTotals({ approved: (data ?? []).length, cost: 0 })
      })
  }, [orgId])

  useEffect(() => {
    loadTotals()
  }, [loadTotals])

  const pending = posts.filter((p) => p.status === 'locked')

  return (
    <div>
      <div className="mt-4 rounded-xl bg-slate-900 border border-slate-800 p-4">
        <div className="text-sm text-slate-400">Approvals logged</div>
        <div className="text-3xl font-bold mt-1">{totals.approved}</div>
        <div className="text-xs text-slate-500 mt-1">OT cost tracking comes with the payroll step</div>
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
            <ApprovalCard key={p.id} post={p} managerId={managerId} onDone={() => { refetch(); loadTotals() }} />
          ))}
        </div>
      )}
    </div>
  )
}