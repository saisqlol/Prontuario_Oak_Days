// Calculadoras obstétricas — funções PURAS, isoladas e determinísticas
// (spec 02 §2.3/§4.1). Sem off-by-one por conversão UTC: operam sobre datas
// locais (America/Sao_Paulo) via componentes ano/mês/dia.

export interface IgResult {
  weeks: number
  days: number
  totalDays: number
  label: string // "10s 4d"
}

const pad = (n: number) => String(n).padStart(2, '0')

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function diffDays(a: Date, b: Date): number {
  const MS = 1000 * 60 * 60 * 24
  // Trunca horas para comparar apenas dias civis (evita off-by-one de fuso).
  const a0 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const b0 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((a0 - b0) / MS)
}

/** Idade Gestacional (semanas + dias) a partir da DUM até uma data de referência. */
export function gestationalAge(dumYmd: string, ref: Date = new Date()): IgResult {
  const dum = parseYmd(dumYmd)
  const total = diffDays(ref, dum)
  if (total < 0) return { weeks: 0, days: 0, totalDays: 0, label: '0s 0d' }
  const weeks = Math.floor(total / 7)
  const days = total % 7
  return { weeks, days, totalDays: total, label: `${weeks}s ${days}d` }
}

/** Regra de Naegele: DPP = DUM + 7 dias + 9 meses (equivalente a "+9 meses + 7 dias"). */
export function dueDateNaegele(dumYmd: string): string {
  const d = parseYmd(dumYmd)
  const due = new Date(d.getFullYear(), d.getMonth() + 9, d.getDate() + 7)
  return toYmd(due)
}

/** IG por CCN (Comprimento Cabeça-Nádega) — tabela de referência simplificada (mm → dias). */
export function gestationalAgeByCrl(crlMm: number): { weeks: number; days: number } {
  // Referência padrão (Hadlock) aproximada por faixas para v1.
  const table: [number, number][] = [
    [5, 42], [10, 49], [15, 56], [20, 63], [25, 70], [30, 77],
    [35, 84], [40, 91], [45, 98], [50, 105], [55, 112], [60, 119],
    [65, 126], [70, 133], [75, 140], [80, 147],
  ]
  let days = 42
  for (const [mm, d] of table) {
    if (crlMm >= mm) days = d
  }
  return { weeks: Math.floor(days / 7), days: days % 7 }
}

export interface Gpa {
  g: number
  p: number
  a: number
  label: string // "G2 P1 A0"
}

/** Fórmula obstétrica G_P_A_ a partir dos desfechos prévios + gestação atual. */
export function computeGpa(
  prior: { outcome: string }[],
  isCurrentlyPregnant: boolean,
): Gpa {
  let p = 0
  let a = 0
  for (const item of prior) {
    if (item.outcome === 'parto_vaginal' || item.outcome === 'cesarea') p++
    else if (item.outcome === 'aborto' || item.outcome === 'ectopica' || item.outcome === 'mola') a++
  }
  const g = prior.length + (isCurrentlyPregnant ? 1 : 0)
  return { g, p, a, label: `G${g} P${p} A${a}` }
}

export type ImcClass = 'baixo_peso' | 'adequado' | 'sobrepeso' | 'obesidade_1' | 'obesidade_2' | 'obesidade_3'

export function computeImc(weightKg: number, heightCm: number): { imc: number; classification: ImcClass; label: string } {
  const h = heightCm / 100
  const imc = weightKg / (h * h)
  let classification: ImcClass
  if (imc < 18.5) classification = 'baixo_peso'
  else if (imc < 25) classification = 'adequado'
  else if (imc < 30) classification = 'sobrepeso'
  else if (imc < 35) classification = 'obesidade_1'
  else if (imc < 40) classification = 'obesidade_2'
  else classification = 'obesidade_3'
  const labels: Record<ImcClass, string> = {
    baixo_peso: 'Baixo peso',
    adequado: 'Adequado',
    sobrepeso: 'Sobrepeso',
    obesidade_1: 'Obesidade grau 1',
    obesidade_2: 'Obesidade grau 2',
    obesidade_3: 'Obesidade grau 3',
  }
  return { imc: Number(imc.toFixed(1)), classification, label: labels[classification] }
}

/** Critério de correção da IG por USG (spec 02, RF-IG-03). */
export function shouldCorrectByUsg(dumIgDays: number, crlWeeks: number): boolean {
  const crlDays = crlWeeks * 7
  const diff = Math.abs(dumIgDays - crlDays)
  if (crlWeeks <= 9) return diff > 5
  if (crlWeeks <= 14) return diff > 7
  return false
}
