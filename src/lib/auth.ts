export interface Persona {
  id: string
  name: string
  role: 'worker' | 'manager'
  email: string
  desc: string
}

// Demo passwords only — this is a fictional seed org, not a real credential.
const DEMO_PASSWORD = 'ganti-demo'

export const PERSONAS: Persona[] = [
  { id: 'aina', name: 'Aina', role: 'worker', email: 'aina@demo.ganti', desc: 'Posts her Saturday shift as a give-away' },
  { id: 'logan', name: 'Logan', role: 'manager', email: 'logan@demo.ganti', desc: 'Approves swaps on the dashboard' },
  { id: 'b', name: 'Worker B', role: 'worker', email: 'b@demo.ganti', desc: 'Close to the weekly hour limit' },
  { id: 'c', name: 'Worker C', role: 'worker', email: 'c@demo.ganti', desc: 'Will lose the race on the cover board' },
]

export function personaPassword(): string {
  return DEMO_PASSWORD
}