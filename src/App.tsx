const personas = [
  { name: 'Aina', role: 'Worker', desc: 'Posts her Saturday shift as a give-away' },
  { name: 'Logan', role: 'Manager', desc: 'Approves swaps on the dashboard' },
  { name: 'Worker B', role: 'Worker', desc: 'Close to the weekly hour limit' },
  { name: 'Worker C', role: 'Worker', desc: 'Will lose the race on the cover board' },
]

export default function App() {
  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold tracking-tight">Ganti</h1>
        <p className="mt-1 text-sm text-slate-400">
          The rota isn&apos;t the problem. What happens after someone can&apos;t make it is.
        </p>
        <div className="mt-6 space-y-2">
          {personas.map((p) => (
            <button
              key={p.name}
              onClick={() => alert(`Login as ${p.name} (${p.role}) — coming soon`)}
              className="w-full text-left rounded-xl bg-slate-900 border border-slate-800 p-4
                         hover:border-emerald-500 transition-colors"
            >
              <div className="font-semibold">
                {p.name} <span className="text-xs font-normal text-emerald-400 ml-1">{p.role}</span>
              </div>
              <div className="text-sm text-slate-400">{p.desc}</div>
            </button>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-500">
          Demo persona picker — real auth (email magic link) comes next.
        </p>
      </div>
    </div>
  )
}