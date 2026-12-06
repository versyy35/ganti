import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { PERSONAS, personaPassword } from './lib/auth'
import { useRota, type RotaShift } from './hooks/useRota'
import { PostShiftSheet } from './components/PostShiftSheet'
import { CoverBoard } from './components/CoverBoard'
import { ManagerDashboard } from './components/ManagerDashboard'

function RotaView({ userId, name, onSignOut }: { userId: string; name: string; onSignOut: () => void }) {
  const { shifts, loading, refetch } = useRota(userId)
  const [posting, setPosting] = useState<RotaShift | null>(null)
  const [orgId, setOrgId] = useState<string | null>(null)
  const [role, setRole] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('users')
      .select('org_id, role')
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        if (data) {
          setOrgId(data.org_id)
          setRole(data.role)
        }
      })
  }, [userId])

const weekHours = shifts
  .filter((s) => {
    const d = new Date(s.date + 'T00:00:00')
    const day = (d.getDay() || 7) // 1=Mon..7=Sun
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - ((start.getDay() || 7) - 1))
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    return d >= start && d < end
  })
  .reduce((a, s) => a + s.baseHours, 0)

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 p-4 max-w-md mx-auto">
      <div className="flex items-center justify-between py-4">
        <div>
          <h1 className="text-xl font-bold">Ganti</h1>
          <p className="text-sm text-slate-400">Hi {name}</p>
        </div>
        <button onClick={onSignOut} className="text-sm text-slate-400 hover:text-slate-200">
          Sign out
        </button>
      </div>

      <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
        <div className="text-sm text-slate-400">Hours this week</div>
        <div className="text-3xl font-bold mt-1">
          {weekHours}
          <span className="text-lg text-slate-400">/45</span>
        </div>
      </div>

      {role === 'manager' || role === 'owner'
        ? orgId && <ManagerDashboard orgId={orgId} managerId={userId} />
        : orgId && <CoverBoard orgId={orgId} userId={userId} />}

      <h2 className="mt-6 mb-2 text-sm font-semibold text-slate-400 uppercase tracking-wide">
        Your upcoming shifts — tap one if you can&apos;t make it
      </h2>
      {loading ? (
        <p className="text-slate-500 text-sm">Loading…</p>
      ) : shifts.length === 0 ? (
        <p className="text-slate-500 text-sm">No upcoming shifts.</p>
      ) : (
        <div className="space-y-2">
          {shifts.map((s) => (
            <div
              key={s.id}
              onClick={() => setPosting(s)}
              className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex justify-between items-center cursor-pointer hover:border-emerald-500 transition-colors"
            >
              <div>
                <div className="font-semibold">
                  {new Date(s.date + 'T00:00:00').toLocaleDateString('en-MY', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </div>
                <div className="text-sm text-slate-400">
                  {s.startTime}–{s.endTime} · {s.station ?? 'General'}
                </div>
              </div>
              <div className="text-sm text-slate-300">{s.baseHours}h</div>
            </div>
          ))}
        </div>
      )}

      {posting && orgId && (
        <PostShiftSheet
          shift={posting}
          userId={userId}
          orgId={orgId}
          onClose={() => setPosting(null)}
          onPosted={() => {
            setPosting(null)
            refetch()
          }}
        />
      )}
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<{ userId: string; name: string } | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user
      if (u) setSession({ userId: u.id, name: (u.user_metadata?.name as string) ?? 'Worker' })
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      const u = s?.user
      setSession(u ? { userId: u.id, name: (u.user_metadata?.name as string) ?? 'Worker' } : null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  if (!session) {
    return (
      <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold tracking-tight">Ganti</h1>
          <p className="mt-1 text-sm text-slate-400">
            The rota isn&apos;t the problem. What happens after someone can&apos;t make it is.
          </p>
          <div className="mt-6 space-y-2">
            {PERSONAS.map((p) => (
              <button
                key={p.email}
                onClick={() => supabase.auth.signInWithPassword({ email: p.email, password: personaPassword() })}
                className="w-full text-left rounded-xl bg-slate-900 border border-slate-800 p-4 hover:border-emerald-500 transition-colors"
              >
                <div className="font-semibold">
                  {p.name} <span className="text-xs font-normal text-emerald-400 ml-1">{p.role}</span>
                </div>
                <div className="text-sm text-slate-400">{p.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return <RotaView userId={session.userId} name={session.name} onSignOut={() => supabase.auth.signOut()} />
}