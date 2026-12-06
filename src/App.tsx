import { useState } from 'react'
import { supabase } from './lib/supabase'
import { PERSONAS, personaPassword } from './lib/auth'

export default function App() {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [who, setWho] = useState<string | null>(null)

  async function login(email: string, name: string) {
    setBusy(email)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: personaPassword(),
    })
    if (error) {
      setError(error.message)
      setBusy(null)
      return
    }
    setWho(name)
    setBusy(null)
  }

  if (who) {
    return (
      <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="text-2xl font-bold">Signed in as {who}</div>
          <button
            onClick={() => supabase.auth.signOut().then(() => setWho(null))}
            className="mt-4 rounded-lg bg-slate-800 px-4 py-2 hover:bg-slate-700"
          >
            Sign out
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-tight">Ganti</h1>
        <p className="mt-1 text-sm text-slate-400">
          The rota isn&apos;t the problem. What happens after someone can&apos;t make it is.
        </p>
        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
        <div className="mt-6 space-y-2">
          {PERSONAS.map((p) => (
            <button
              key={p.email}
              onClick={() => login(p.email, p.name)}
              disabled={busy !== null}
              className="w-full text-left rounded-xl bg-slate-900 border border-slate-800 p-4
                         hover:border-emerald-500 transition-colors disabled:opacity-50"
            >
              <div className="font-semibold">
                {p.name} <span className="text-xs font-normal text-emerald-400 ml-1">{p.role}</span>
              </div>
              <div className="text-sm text-slate-400">{p.desc}</div>
            </button>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-500">
          Demo personas — email magic link for real signups comes later.
        </p>
      </div>
    </div>
  )
}