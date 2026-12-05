// Cadastro/edição de paciente — campos mínimos legais (Res. 1.638/2002 §2.1)
// + campos de saúde da mulher (spec 02 §1.1).

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import type { GoStatus, MacType, PatientLegalData, PatientGoData, PatientGeraisData } from '../types'
import { isValidCpf, formatCpf } from '../lib/utils'
import { GO_STATUS_LABELS, MAC_LABELS } from '../clinical/catalogs'
import { GeraisAntecedentsBlock } from '../components/GeraisAntecedentsBlock'
import { Button, Card, Chip, Field, Input, Section } from '../components/ui'

const GO_STATUSES: GoStatus[] = ['nao_gestante', 'gestante', 'puerperio', 'climaterio']
const MACS: MacType[] = [
  'nenhum', 'aco_combinado', 'progestageno_oral', 'injetavel_mensal', 'injetavel_trimestral',
  'implante_subdermico', 'diu_cobre', 'diu_hormonal_siu_lng', 'barreira', 'laqueadura',
  'vasectomia_parceiro', 'natural', 'outro',
]

export default function PatientForm() {
  const { id } = useParams()
  const snap = useStore()
  const nav = useNavigate()
  const editing = id ? snap.patients.find((p) => p.id === id) : undefined

  const [legal, setLegal] = useState<PatientLegalData>(
    editing?.legal ?? {
      name: '', birthDate: '', sex: 'feminino', motherName: '', naturality: '',
      address: '', number: '', complement: '', neighborhood: '', city: '', uf: '', cep: '',
      cpf: '', rg: '', rgIssuer: '', guardian: undefined, phone: '', email: '', occupation: '',
    },
  )
  const [go, setGo] = useState<PatientGoData>(
    editing?.go ?? { goStatus: 'nao_gestante', mac: 'nenhum', allergies: [] },
  )
  const [geral, setGeral] = useState<PatientGeraisData>(
    editing?.geral ?? { comorbidities: [], medications: [], allergies: [], familyHistory: [], habits: [], vaccinations: [] },
  )
  const isGeral = (editing?.mode ?? snap.mode) === 'geral'
  const [allergyInput, setAllergyInput] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const setL = (k: keyof PatientLegalData) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setLegal((l) => ({ ...l, [k]: e.target.value }))
  const setG = (k: keyof PatientGoData) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setGo((g) => ({ ...g, [k]: e.target.value }))

  function addAllergy() {
    const a = allergyInput.trim()
    if (!a) return
    setGo((g) => ({ ...g, allergies: [...(g.allergies ?? []), a] }))
    setAllergyInput('')
  }

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!legal.name.trim()) errs.name = 'Nome completo é obrigatório'
    if (!legal.birthDate) errs.birthDate = 'Data de nascimento é obrigatória'
    if (!legal.motherName.trim()) errs.motherName = 'Nome da mãe é obrigatório'
    if (!legal.naturality.trim()) errs.naturality = 'Naturalidade é obrigatória'
    if (!legal.address.trim()) errs.address = 'Endereço é obrigatório'
    if (!legal.city.trim()) errs.city = 'Cidade é obrigatória'
    if (!legal.uf.trim()) errs.uf = 'UF é obrigatória'
    if (legal.cpf && !isValidCpf(legal.cpf)) errs.cpf = 'CPF inválido'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function save() {
    if (!validate()) return
    setBusy(true)
    try {
      const cleanLegal = { ...legal, name: legal.name.trim() }
      const cleanGo = { ...go, allergies: go.allergies?.filter(Boolean) ?? [] }
      if (editing) {
        await pepStore.updatePatient({ ...editing, legal: cleanLegal, go: cleanGo, geral })
      } else {
        await pepStore.createPatient(cleanLegal, cleanGo, isGeral ? 'geral' : 'go', isGeral ? geral : undefined)
      }
      nav('/')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-[22px] font-bold">{editing ? 'Editar paciente' : 'Nova paciente'}</h1>
        <p className="text-[13.5px] text-ink-500">Identificação conforme Res. CFM 1.638/2002</p>
      </div>

      <Section title="1 · Identificação legal">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="Nome completo" required error={errors.name}>
              <Input value={legal.name} onChange={setL('name')} />
            </Field>
          </div>
          <Field label="Data de nascimento" required error={errors.birthDate}>
            <Input type="date" value={legal.birthDate} onChange={setL('birthDate')} />
          </Field>
          <Field label="Sexo">
            <select
              className="w-full min-h-[44px] px-3 rounded-lg border border-line bg-white text-[15px]"
              value={legal.sex}
              onChange={(e) => setLegal((l) => ({ ...l, sex: e.target.value as 'feminino' | 'masculino' }))}
            >
              <option value="feminino">Feminino</option>
              <option value="masculino">Masculino</option>
            </select>
          </Field>
          <Field label="CPF" error={errors.cpf}>
            <Input value={formatCpf(legal.cpf)} onChange={(e) => setLegal((l) => ({ ...l, cpf: e.target.value.replace(/\D/g, '').slice(0, 11) }))} inputMode="numeric" />
          </Field>
          <Field label="Nome da mãe" required error={errors.motherName}>
            <Input value={legal.motherName} onChange={setL('motherName')} />
          </Field>
          <Field label="Naturalidade (município + UF)" required error={errors.naturality}>
            <Input value={legal.naturality} onChange={setL('naturality')} />
          </Field>
          <Field label="RG / documento com foto">
            <Input value={legal.rg} onChange={setL('rg')} />
          </Field>
          <Field label="Órgão emissor">
            <Input value={legal.rgIssuer} onChange={setL('rgIssuer')} />
          </Field>
          <Field label="Endereço (logradouro)" required error={errors.address}>
            <Input value={legal.address} onChange={setL('address')} />
          </Field>
          <Field label="Número">
            <Input value={legal.number} onChange={setL('number')} />
          </Field>
          <Field label="Complemento">
            <Input value={legal.complement} onChange={setL('complement')} />
          </Field>
          <Field label="Bairro">
            <Input value={legal.neighborhood} onChange={setL('neighborhood')} />
          </Field>
          <Field label="Cidade" required error={errors.city}>
            <Input value={legal.city} onChange={setL('city')} />
          </Field>
          <Field label="UF" required error={errors.uf}>
            <Input value={legal.uf} onChange={setL('uf')} maxLength={2} />
          </Field>
          <Field label="CEP">
            <Input value={legal.cep} onChange={setL('cep')} />
          </Field>
          <Field label="Telefone">
            <Input value={legal.phone} onChange={setL('phone')} />
          </Field>
          <Field label="E-mail">
            <Input value={legal.email} onChange={setL('email')} />
          </Field>
          <Field label="Profissão" hint="Usada em atestados e licença-maternidade">
            <Input value={legal.occupation} onChange={setL('occupation')} />
          </Field>
        </div>
      </Section>

      {!isGeral && (
      <Section title="2 · Saúde da mulher (GO)">
        <div className="space-y-4">
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">Status gestacional</span>
            <div className="flex flex-wrap gap-2">
              {GO_STATUSES.map((s) => (
                <Chip key={s} selected={go.goStatus === s} onClick={() => setGo((g) => ({ ...g, goStatus: s }))}>
                  {GO_STATUS_LABELS[s]}
                </Chip>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Idade da menarca (anos)">
              <Input type="number" value={go.menarcheAge ?? ''} onChange={(e) => setGo((g) => ({ ...g, menarcheAge: Number(e.target.value) }))} />
            </Field>
            <Field label="DUM (última menstruação)">
              <Input type="date" value={go.lastMenstruation ?? ''} onChange={(e) => setGo((g) => ({ ...g, lastMenstruation: e.target.value }))} />
            </Field>
            <Field label="Último parto/aborto (data)">
              <Input type="date" value={go.lastDeliveryAbortion ?? ''} onChange={(e) => setGo((g) => ({ ...g, lastDeliveryAbortion: e.target.value }))} />
            </Field>
            <Field label="Método anticoncepcional (MAC)">
              <select
                className="w-full min-h-[44px] px-3 rounded-lg border border-line bg-white text-[15px]"
                value={go.mac}
                onChange={(e) => setGo((g) => ({ ...g, mac: e.target.value as MacType }))}
              >
                {MACS.map((m) => (
                  <option key={m} value={m}>
                    {MAC_LABELS[m]}
                  </option>
                ))}
              </select>
            </Field>
            {(go.mac === 'diu_cobre' || go.mac === 'diu_hormonal_siu_lng' || go.mac === 'implante_subdermico') && (
              <>
                <Field label="Data de inserção">
                  <Input type="date" value={go.macStartDate ?? ''} onChange={(e) => setGo((g) => ({ ...g, macStartDate: e.target.value }))} />
                </Field>
                <Field label="Vencimento / troca">
                  <Input type="date" value={go.macExpiryDate ?? ''} onChange={(e) => setGo((g) => ({ ...g, macExpiryDate: e.target.value }))} />
                </Field>
              </>
            )}
          </div>
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">Alergias (destaque no cabeçalho)</span>
            <div className="flex gap-2 mb-2">
              <Input value={allergyInput} onChange={(e) => setAllergyInput(e.target.value)} placeholder="Ex.: penicilina" onKeyDown={(e) => e.key === 'Enter' && addAllergy()} />
              <Button onClick={addAllergy}>Adicionar</Button>
            </div>
            {go.allergies?.length ? (
              <div className="flex flex-wrap gap-2">
                {go.allergies.map((a, i) => (
                  <Chip key={i} tone="terracotta">{a}</Chip>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </Section>
      )}

      {isGeral && (
        <Section title="2 · Antecedentes e contexto (Geral)">
          <GeraisAntecedentsBlock value={geral} onChange={setGeral} />
        </Section>
      )}

      <Section title="3 · Representante legal (obrigatório para menores)">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Nome do responsável">
            <Input
              value={legal.guardian?.name ?? ''}
              onChange={(e) => setLegal((l) => ({ ...l, guardian: { ...l.guardian, name: e.target.value, documentType: l.guardian?.documentType ?? 'RG', document: l.guardian?.document ?? '', cpf: l.guardian?.cpf ?? '' } }))}
            />
          </Field>
          <Field label="CPF do responsável">
            <Input
              value={legal.guardian?.cpf ?? ''}
              onChange={(e) => setLegal((l) => ({ ...l, guardian: { ...l.guardian, cpf: e.target.value, name: l.guardian?.name ?? '', documentType: l.guardian?.documentType ?? 'RG', document: l.guardian?.document ?? '' } }))}
            />
          </Field>
          <Field label="Documento com foto">
            <Input
              value={legal.guardian?.document ?? ''}
              onChange={(e) => setLegal((l) => ({ ...l, guardian: { ...l.guardian, document: e.target.value, name: l.guardian?.name ?? '', documentType: l.guardian?.documentType ?? 'RG', cpf: l.guardian?.cpf ?? '' } }))}
            />
          </Field>
        </div>
      </Section>

      <div className="flex gap-3 justify-end pb-8">
        <Button onClick={() => nav(-1)}>Cancelar</Button>
        <Button variant="primary" disabled={busy} onClick={save}>
          {busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar paciente'}
        </Button>
      </div>
    </div>
  )
}
