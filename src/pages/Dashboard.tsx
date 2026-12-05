// Dashboard / lista de pacientes com busca global.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Users } from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import { ageFromBirthDate, formatCpf } from '../lib/utils'
import { computeGpa } from '../clinical/calculators'
import { Button, Card, EmptyState, Input } from '../components/ui'

export default function Dashboard() {
  const snap = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')

  const patients = useMemo(() => pepStore.searchPatients(q, snap.mode), [q, snap.mode, snap.patients])

  const isGeral = snap.mode === 'geral'

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-[22px] font-bold">{isGeral ? 'Pacientes — Clínica Geral' : 'Pacientes — Ginecologia & Obstetrícia'}</h1>
          <p className="text-[13.5px] text-ink-500">{patients.length} paciente(s) neste modo</p>
        </div>
        <Button variant="primary" onClick={() => nav('/pacientes/nova')}>
          <span className="inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Nova paciente
          </span>
        </Button>
      </div>

      <div className="relative mb-5">
        <Search className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          className="pl-9"
          placeholder="Buscar por nome ou CPF… (Cmd/Ctrl+K)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar paciente"
        />
      </div>

      {patients.length === 0 ? (
        <Card>
          <EmptyState
            title={q ? 'Nenhuma paciente encontrada' : isGeral ? 'Nenhuma paciente no PEP Geral' : 'Nenhuma paciente ainda'}
            description={q ? 'Tente outro nome ou CPF.' : isGeral ? 'Cadastre a primeira paciente da Clínica Geral, ou alterne para o PEP GO.' : 'Cadastre a primeira paciente para começar o prontuário.'}
            action={
              !q ? (
                <Button variant="primary" onClick={() => nav('/pacientes/nova')}>
                  Cadastrar primeira paciente
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="space-y-2">
          {patients.map((p) => {
            const gpa = computeGpa(p.priorObstetrics, p.go.goStatus === 'gestante')
            const geralComorbidities = p.mode === 'geral' ? (p.geral?.comorbidities?.filter((c) => c.status === 'ativo') ?? []) : []
            const geralAllergies = p.mode === 'geral' ? (p.geral?.allergies?.filter((a) => a.active) ?? []) : []
            return (
              <li key={p.id}>
                <Link
                  to={`/pacientes/${p.id}`}
                  className="block bg-surface rounded-card shadow-soft border border-line hover:border-salvia-600 px-5 py-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-full ${p.mode === 'geral' ? 'bg-clinic-100 text-clinic-600' : 'bg-salvia-100 text-salvia-700'} flex items-center justify-center shrink-0`}>
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{p.legal.name}</p>
                        <p className="text-[13px] text-ink-500">
                          {ageFromBirthDate(p.legal.birthDate)} anos · CPF {formatCpf(p.legal.cpf)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {p.mode === 'geral' ? (
                        <>
                          {geralComorbidities.length > 0 && (
                            <div className="text-[13px] font-semibold text-clinic-600">
                              {geralComorbidities.slice(0, 2).map((c) => c.condition).join(' · ')}
                              {geralComorbidities.length > 2 ? ' +' : ''}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-[14px] font-bold tnum text-salvia-700">{gpa.label}</div>
                      )}
                      {(p.mode === 'geral' ? geralAllergies.length > 0 : (p.go.allergies?.length ?? 0) > 0) && (
                        <div className="text-[12px] font-semibold text-terracotta-500">Alergias</div>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
