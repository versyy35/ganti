import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { shareShiftLink } from '../lib/whatsapp'
import type { RotaShift } from '../hooks/useRota'

type PostType = 'swap' | 'give' | 'drop'

export function PostShiftSheet({
  shift,
  userId,
  orgId,
  onClose,
  onPosted,
}: {
  shift: RotaShift
  userId: string
  orgId: string
  onClose: () => void
  onPosted: () => void
}) {
  const [type, setType] = useState<PostType>('give')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [posted, setPosted] = useState(false)

  async function post() {
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('swap_posts').insert({
      org_id: orgId,
      shift_id: shift.id,
      posted_by: userId,
      type,
      status: 'open',
    })
    if (error) {
      setError(error.message)
      setBusy(false)
      return
    }
    setBusy(false)
    setPosted(true)
  }

  const options: { value: PostType; label: string; desc: string }[] = [
    { value: 'give', label: 'Give away', desc: 'Someone takes this shift' },
    { value: 'swap', label: 'Swap', desc: 'Exchange for one of theirs (give-back comes later)' },
    { value: 'drop', label: 'Drop', desc: 'Release it — manager must find cover' },
  ]

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-lg">Can&apos;t make this shift?</h3>
        <p className="text-sm text-slate-400 mt-1">
          {new Date(shift.date + 'T00:00:00').toLocaleDateString('en-MY', {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
          })}
          {' · '}
          {shift.startTime}–{shift.endTime} · {shift.station ?? 'General'}
        </p>

        {!posted ? (
          <>
            <div className="mt-4 space-y-2">
              {options.map((o) => (
                <button
                  key={o.value}
                  onClick={() => setType(o.value)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors ${
                    type === o.value
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                  }`}
                >
                  <div className="font-semibold text-sm">{o.label}</div>
                  <div className="text-xs text-slate-400">{o.desc}</div>
                </button>
              ))}
            </div>

            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

            <div className="mt-5 flex gap-2">
              <button onClick={onClose} className="flex-1 rounded-xl border border-slate-700 p-3 text-sm hover:bg-slate-800">
                Cancel
              </button>
              <button
                onClick={post}
                disabled={busy}
                className="flex-1 rounded-xl bg-emerald-600 p-3 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
              >
                {busy ? 'Posting…' : 'Post it'}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-4">
            <p className="text-sm text-emerald-400">Posted to the cover board ✓</p>
            <a
              href={shareShiftLink(shift)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block text-center rounded-xl bg-[#25D366] p-3 text-sm font-semibold text-white"
            >
              Share to WhatsApp
            </a>
            <button
              onClick={onPosted}
              className="mt-2 w-full rounded-xl border border-slate-700 p-2 text-sm hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  )
}