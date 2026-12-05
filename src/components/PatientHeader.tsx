// Cabeçalho da ficha — visão de 3 segundos (spec 04 §4.2 e spec 07 §3).
// Variante por modo: gestacional (GO) vs comorbidades/alergias (Geral).

import type { GestationalEpisode, Patient } from '../types'
import { ageFromBirthDate, formatDate, formatCpf } from '../lib/utils'
import { computeGpa, gestationalAge, dueDateNaegele, toYmd } from '../clinical/calculators'
import { MAC_LABELS, GO_STATUS_LABELS } from '../clinical/catalogs'
import { Card } from './ui'

export function GestationalCard({ episode, asOf = new Date() }: { episode: GestationalEpisode; asOf?: Date }) {
  const baseDum = episode.reference === 'usg' && episode.correctedDum ? episode.correctedDum : episode.dum
  const ig = gestationalAge(baseDum, asOf)
  const dpp = dueDateNaegele(baseDum)
  const igDum = episode.dum ? gestationalAge(episode.dum, asOf) : null
  return (
    <Card className="p-4 bg-lavanda-100/60 border-lavanda-500/30">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <div>
          <div className="text-[12.5px] font-medium text-ink-500">IG hoje</div>
          <div className="text-[24px] font-bold tnum text-ink-900">
            {ig.weeks} sem + {ig.days} dias
          </div>
        </div>
        <div>
          <div className="text-[12.5px] font-medium text-ink-500">DPP (Naegele)</div>
          <div className="text-[20px] font-semibold tnum">{formatDate(dpp)}</div>
        </div>
        <div>
          <div className="text-[12.5px] font-medium text-ink-500">IG de referência</div>
          <div className="text-[15px] font-semibold text-lavanda-500">
            {episode.reference === 'usg' ? 'Corrigida por USG' : 'DUM'}
          </div>
        </div>
      </div>
      {igDum && episode.reference === 'usg' && (
        <p className="text-[12.5px] text-ink-500 mt-2">
          IG pela DUM: {igDum.weeks}s {igDum.days}d · Corrigida por USG (DUM {formatDate(episode.correctedDum ?? '')})
        </p>
      )}
      {episode.rhNegative && (
        <p className="text-[12.5px] font-semibold text-terracotta-500 mt-1">
          Rh negativo — lembrar Coombs indireto e imunoglobulina anti-D.
        </p>
      )}
      {episode.risk === 'alto_risco' && (
        <p className="text-[12.5px] font-semibold text-danger-600 mt-1">Risco gestacional: alto{episode.riskFactor ? ` — ${episode.riskFactor}` : ''}</p>
      )}
    </Card>
  )
}

/** Resumo clínico do modo Geral (comorbidades + alergias + medicamentos) — spec 07 §3. */
export function GeraisHeaderSummary({ patient }: { patient: Patient }) {
  const geral = patient.geral
  const allergies = geral?.allergies?.filter((a) => a.active) ?? []
  const comorbidities = geral?.comorbidities?.filter((c) => c.status === 'ativo') ?? []
  const medications = geral?.medications?.filter((m) => m.active) ?? []
  const hasGraveAllergy = allergies.some((a) => a.severity === 'grave')

  return (
    <div className="space-y-3">
      <div
        className={`rounded-lg px-4 py-3 text-[14px] font-medium ${
          hasGraveAllergy
            ? 'bg-danger-100 text-danger-600'
            : allergies.length > 0
              ? 'bg-terracotta-100 text-terracotta-500'
              : 'bg-subtle text-ink-500'
        }`}
      >
        {allergies.length > 0
          ? `Alergias: ${allergies.map((a) => `${a.agent}${a.severity === 'grave' ? ' (grave)' : ''}`).join(', ')}`
          : 'Sem alergias registradas'}
      </div>

      <div className="flex flex-wrap gap-2">
        {comorbidities.length > 0 ? (
          comorbidities.map((c) => (
            <span key={c.id} className="bg-clinic-100 text-clinic-600 rounded-lg px-3 py-1.5 text-[13px] font-semibold">
              {c.condition}
            </span>
          ))
        ) : (
          <span className="text-[13px] text-ink-500">Sem comorbidades ativas registradas</span>
        )}
      </div>

      <p className="text-[13px] text-ink-700">
        <strong>Medicamentos em uso:</strong>{' '}
        {medications.length > 0 ? medications.map((m) => `${m.name} ${m.dose}`).join(' · ') : 'nenhum registrado'}
      </p>
    </div>
  )
}

export function PatientHeader({
  patient,
  activeEpisode,
}: {
  patient: Patient
  activeEpisode?: GestationalEpisode
}) {
  const age = ageFromBirthDate(patient.legal.birthDate)

  if (patient.mode === 'geral') {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight">{patient.legal.name}</h1>
          <p className="text-[14px] text-ink-500">
            {age} anos · {formatDate(patient.legal.birthDate)} · CPF {formatCpf(patient.legal.cpf)} ·{' '}
            {patient.legal.sex === 'feminino' ? 'Feminino' : 'Masculino'}
          </p>
        </div>
        <GeraisHeaderSummary patient={patient} />
      </div>
    )
  }

  const isPregnant = patient.go.goStatus === 'gestante' || !!(activeEpisode && !activeEpisode.closed)
  const gpa = computeGpa(patient.priorObstetrics, isPregnant)
  const allergies = patient.go.allergies?.filter(Boolean) ?? []
  const hasAllergies = allergies.length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight">{patient.legal.name}</h1>
          <p className="text-[14px] text-ink-500">
            {age} anos · {formatDate(patient.legal.birthDate)} · CPF {formatCpf(patient.legal.cpf)} ·{' '}
            {GO_STATUS_LABELS[patient.go.goStatus] ?? patient.go.goStatus}
          </p>
        </div>
        <div className="flex gap-2">
          <div className="bg-salvia-100 text-salvia-700 rounded-lg px-3 py-2 text-[15px] font-bold tnum">{gpa.label}</div>
          <div className="bg-subtle rounded-lg px-3 py-2 text-[13px] text-ink-700">
            MAC: {MAC_LABELS[patient.go.mac] ?? patient.go.mac}
            {patient.go.macExpiryDate && ` · troca ${formatDate(patient.go.macExpiryDate)}`}
          </div>
        </div>
      </div>

      <div
        className={`rounded-lg px-4 py-3 text-[14px] font-medium ${
          hasAllergies ? 'bg-terracotta-100 text-terracotta-500' : 'bg-subtle text-ink-500'
        }`}
      >
        {hasAllergies ? `Alergias: ${allergies.join(', ')}` : 'Sem alergias registradas'}
      </div>

      {activeEpisode && !activeEpisode.closed && <GestationalCard episode={activeEpisode} />}

      {patient.go.goStatus === 'gestante' && !activeEpisode && (
        <p className="text-[13px] text-terracotta-500">Status "gestante" sem episódio gestacional ativo — considere iniciar a gestação.</p>
      )}
    </div>
  )
}

/** Data de hoje em AAAA-MM-DD local (para o card calcular IG "hoje"). */
export function todayAsYmd(): string {
  return toYmd(new Date())
}
