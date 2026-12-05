// Switch segmentado "PEP GO | PEP Geral" (spec 07 §1) — acessível, radiogroup.

import type { Mode } from '../types'
import { Baby, Stethoscope } from 'lucide-react'

export function ModeBadge({ mode }: { mode: Mode }) {
  return (
    <span
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
        mode === 'geral' ? 'bg-clinic-100 text-clinic-600' : 'bg-salvia-100 text-salvia-700'
      }`}
    >
      {mode === 'geral' ? <Stethoscope className="w-3.5 h-3.5" /> : <Baby className="w-3.5 h-3.5" />}
      {mode === 'geral' ? 'PEP Geral · Clínica Geral' : 'PEP GO · Ginecologia & Obstetrícia'}
    </span>
  )
}

export function ModeSwitch({
  value,
  onChange,
}: {
  value: Mode
  onChange: (next: Mode) => void
}) {
  const options: { value: Mode; label: string; short: string }[] = [
    { value: 'go', label: 'PEP GO', short: 'GO' },
    { value: 'geral', label: 'PEP Geral', short: 'Geral' },
  ]
  return (
    <div
      role="radiogroup"
      aria-label="Modo do prontuário"
      aria-roledescription="seletor de modo"
      className="inline-flex rounded-lg border border-line bg-white p-1"
    >
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            aria-label={o.value === 'go' ? 'PEP GO — Ginecologia & Obstetrícia' : 'PEP Geral — Clínica Geral'}
            onClick={() => onChange(o.value)}
            className={`px-3 py-1.5 rounded-md text-[13.5px] font-semibold min-h-[36px] transition-colors ${
              active
                ? o.value === 'geral'
                  ? 'bg-clinic-600 text-white'
                  : 'bg-salvia-600 text-white'
                : 'text-ink-700 hover:bg-subtle'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
