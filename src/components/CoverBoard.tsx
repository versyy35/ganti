import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useCoverBoard, type BoardPost } from '../hooks/useCoverBoard'

export function CoverBoard({ orgId, userId }: { orgId: string; userId: string }) {
  const { posts, loading, errorMsg, refetch } = useCoverBoard(orgId)
  const [message, setMessage] = useState<{ text: string; won: boolean } | null>(null)
  const [claiming, setClaiming] = useState<string | null>(null)

  async function claim(post: BoardPost) {
    setClaiming(post.id)
    setMessage(null)
    const { data, error } = await supabase.rpc('claim_swap', {
      p_post_id: post.id,
      p_user: userId,
    })
    setClaiming(null)
    if (error) {
      setMessage({ text: error.message, won: false })
      refetch()
      return
    }
    if (data === true) {
      setMessage({ text: 'You got it! Pending manager approval.', won: true })
    } else {
      setMessage({ text: 'Too late — someone already took this.', won: false })
    }
    refetch()
  }

  return (
    <div>
      <h2 className="mt-6 mb-2 text-sm font-semibold text-slate-400 uppercase tracking-wide">Cover board</h2>
      {message && (
        <div
          className={`rounded-xl p-3 text-sm mb-3 ${
            message.won
              ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-700'
              : 'bg-red-900/40 text-red-300 border border-red-700'
          }`}
        >
          {message.text}
        </div>
      )}
      {loading ? (
        <p className="text-slate-500 text-sm">Loading…</p>
      ) : errorMsg ? (
        <p className="text-red-400 text-sm">Board error: {errorMsg}</p>
      ) : posts.length === 0 ? (
        <p className="text-slate-500 text-sm">Nothing on the board right now.</p>
      ) : (
        <div className="space-y-2">
          {posts.map((p) => (
            <div key={p.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4">
              <div className="flex justify-between items-center">
                <div>
                  <div className="font-semibold">
                    {new Date(p.date + 'T00:00:00').toLocaleDateString('en-MY', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                    {' · '}
                    {p.start_time}–{p.end_time}
                  </div>
                  <div className="text-sm text-slate-400">
                    {p.station ?? 'General'} · posted by {p.posted_by_name} · {p.type}
                  </div>
                </div>
                {p.status === 'open' ? (
                  <button
                    onClick={() => claim(p)}
                    disabled={claiming !== null}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {claiming === p.id ? '…' : 'Take it'}
                  </button>
                ) : (
                  <span className="text-xs text-amber-400 border border-amber-700 rounded-lg px-2 py-1">
                    Locked — pending approval
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}