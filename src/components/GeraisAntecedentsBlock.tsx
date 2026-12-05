// Bloco "Antecedentes e contexto" do cadastro em Clínica Geral (spec 07 §4).
// Componente controlado: recebe value e emite onChange com o PatientGeraisData completo.

import { useState } from 'react'
import type {
  Allergy, AllergyCategory, AllergySeverity, Comorbidity, FamilyHistory, Habit,
  MedicationInUse, PatientGeraisData, Vaccination,
} from '../types'
import { randomId } from '../lib/utils'
import { COMORBIDITY_SUGGESTIONS } from '../clinical/catalogsGeral'
import { Button, Field, Input, Select } from './ui'

const HABIT_KINDS: Habit['kind'][] = ['tabagismo', 'etilismo', 'atividade_fisica', 'alimentacao', 'sono', 'substancias', 'outro']
const HABIT_LABELS: Record<string, string> = {
  tabagismo: 'Tabagismo', etilismo: 'Etilismo', atividade_fisica: 'Atividade física',
  alimentacao: 'Alimentação', sono: 'Sono', substancias: 'Substâncias', outro: 'Outro',
}

function emptyGeral(): PatientGeraisData {
  return { comorbidities: [], medications: [], allergies: [], familyHistory: [], habits: [], vaccinations: [] }
}

export function GeraisAntecedentsBlock({
  value,
  onChange,
}: {
  value?: PatientGeraisData
  onChange: (g: PatientGeraisData) => void
}) {
  const g = value ?? emptyGeral()
  const patch = (partial: Partial<PatientGeraisData>) => onChange({ ...g, ...partial })

  return (
    <div className="space-y-5">
      <ComorbiditiesBlock
        list={g.comorbidities}
        onChange={(comorbidities) => patch({ comorbidities })}
      />
      <MedicationsBlock
        list={g.medications}
        onChange={(medications) => patch({ medications })}
      />
      <AllergiesBlock
        list={g.allergies}
        onChange={(allergies) => patch({ allergies })}
      />
      <FamilyBlock
        list={g.familyHistory}
        onChange={(familyHistory) => patch({ familyHistory })}
      />
      <HabitsBlock
        list={g.habits}
        onChange={(habits) => patch({ habits })}
      />
      <VaccinesBlock
        list={g.vaccinations}
        onChange={(vaccinations) => patch({ vaccinations })}
      />
    </div>
  )
}

function ComorbiditiesBlock({ list, onChange }: { list: Comorbidity[]; onChange: (l: Comorbidity[]) => void }) {
  const [condition, setCondition] = useState('')
  const [year, setYear] = useState('')
  function add(c?: string, status: Comorbidity['status'] = 'ativo') {
    const cond = (c ?? condition).trim()
    if (!cond) return
    onChange([...list, { id: randomId(), condition: cond, status, onsetYear: year ? Number(year) : undefined }])
    setCondition('')
    setYear('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Comorbidades / antecedentes pessoais</span>
      <div className="flex flex-wrap gap-2 mb-2">
        {COMORBIDITY_SUGGESTIONS.map((c) => {
          const exists = list.some((x) => x.condition === c && x.status === 'ativo')
          return (
            <button
              key={c}
              type="button"
              className={`px-2.5 py-1 rounded-lg border text-[12.5px] ${exists ? 'bg-clinic-100 text-clinic-600 border-clinic-600/30' : 'bg-white text-ink-700 border-line'}`}
              onClick={() => (exists ? onChange(list.filter((x) => !(x.condition === c && x.status === 'ativo'))) : add(c))}
            >
              {c}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Outra condição"><Input className="w-52" value={condition} onChange={(e) => setCondition(e.target.value)} /></Field>
        <Field label="Ano de início"><Input className="w-28" type="number" value={year} onChange={(e) => setYear(e.target.value)} /></Field>
        <Button variant="secondary" onClick={() => add()}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((c) => (
            <li key={c.id} className="flex items-center gap-2 text-[13.5px]">
              <span className={`px-2 py-0.5 rounded ${c.status === 'ativo' ? 'bg-clinic-100 text-clinic-600' : 'bg-subtle text-ink-500'}`}>
                {c.condition}{c.onsetYear ? ` (${c.onsetYear})` : ''}
              </span>
              <button type="button" className="text-[12px] text-ink-500 underline" onClick={() => onChange(list.map((x) => (x.id === c.id ? { ...x, status: x.status === 'ativo' ? 'resolvido' : 'ativo' } : x)))}>
                {c.status === 'ativo' ? 'marcar resolvido' : 'reativar'}
              </button>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== c.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MedicationsBlock({ list, onChange }: { list: MedicationInUse[]; onChange: (l: MedicationInUse[]) => void }) {
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  const [freq, setFreq] = useState('')
  function add() {
    if (!name.trim()) return
    onChange([...list, { id: randomId(), name: name.trim(), dose: dose.trim(), frequency: freq.trim(), active: true }])
    setName(''); setDose(''); setFreq('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Medicações em uso contínuo</span>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Medicamento"><Input className="w-48" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Dose"><Input className="w-32" value={dose} onChange={(e) => setDose(e.target.value)} placeholder="50 mg" /></Field>
        <Field label="Frequência"><Input className="w-44" value={freq} onChange={(e) => setFreq(e.target.value)} placeholder="1x/dia" /></Field>
        <Button variant="secondary" onClick={add}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-[13.5px]">
              <span className={m.active ? 'text-ink-900' : 'text-ink-500 line-through'}>{m.name} {m.dose} · {m.frequency}</span>
              <button type="button" className="text-[12px] text-ink-500 underline" onClick={() => onChange(list.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)))}>
                {m.active ? 'suspender' : 'reativar'}
              </button>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== m.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AllergiesBlock({ list, onChange }: { list: Allergy[]; onChange: (l: Allergy[]) => void }) {
  const [agent, setAgent] = useState('')
  const [category, setCategory] = useState<AllergyCategory>('medicamento')
  const [reaction, setReaction] = useState('')
  const [severity, setSeverity] = useState<AllergySeverity>('moderada')
  function add() {
    if (!agent.trim()) return
    onChange([...list, { id: randomId(), agent: agent.trim(), category, reaction: reaction.trim(), severity, active: true }])
    setAgent(''); setReaction('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Alergias / hipersensibilidades (destaque no cabeçalho)</span>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Agente"><Input className="w-44" value={agent} onChange={(e) => setAgent(e.target.value)} placeholder="Penicilina" /></Field>
        <Field label="Categoria">
          <Select className="w-40" value={category} onChange={(e) => setCategory(e.target.value as AllergyCategory)}>
            <option value="medicamento">Medicamento</option>
            <option value="alimento">Alimento</option>
            <option value="latex">Látex</option>
            <option value="contraste">Contraste</option>
            <option value="outro">Outro</option>
          </Select>
        </Field>
        <Field label="Reação"><Input className="w-44" value={reaction} onChange={(e) => setReaction(e.target.value)} placeholder="urticária" /></Field>
        <Field label="Gravidade">
          <Select className="w-36" value={severity} onChange={(e) => setSeverity(e.target.value as AllergySeverity)}>
            <option value="leve">Leve</option>
            <option value="moderada">Moderada</option>
            <option value="grave">Grave</option>
          </Select>
        </Field>
        <Button variant="secondary" onClick={add}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-[13.5px]">
              <span className={a.severity === 'grave' ? 'text-danger-600 font-semibold' : 'text-ink-900'}>
                {a.agent} ({a.category}) — {a.reaction || 'sem reação descrita'} [{a.severity}]
              </span>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== a.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function FamilyBlock({ list, onChange }: { list: FamilyHistory[]; onChange: (l: FamilyHistory[]) => void }) {
  const [condition, setCondition] = useState('')
  const [relation, setRelation] = useState('')
  function add() {
    if (!condition.trim()) return
    onChange([...list, { id: randomId(), condition: condition.trim(), relation: relation.trim() || 'familiar' }])
    setCondition(''); setRelation('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Antecedentes familiares</span>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Condição"><Input className="w-48" value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="HAS, DM, câncer…" /></Field>
        <Field label="Parentesco"><Input className="w-40" value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="pai, mãe, irmão…" /></Field>
        <Button variant="secondary" onClick={add}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((f) => (
            <li key={f.id} className="flex items-center gap-2 text-[13.5px]">
              <span>{f.condition} — {f.relation}</span>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== f.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function HabitsBlock({ list, onChange }: { list: Habit[]; onChange: (l: Habit[]) => void }) {
  const [kind, setKind] = useState<Habit['kind']>('tabagismo')
  const [detail, setDetail] = useState('')
  function add() {
    if (!detail.trim()) return
    onChange([...list, { id: randomId(), kind, detail: detail.trim() }])
    setDetail('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Hábitos e contexto</span>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Tipo">
          <Select className="w-44" value={kind} onChange={(e) => setKind(e.target.value as Habit['kind'])}>
            {HABIT_KINDS.map((k) => <option key={k} value={k}>{HABIT_LABELS[k]}</option>)}
          </Select>
        </Field>
        <Field label="Detalhe"><Input className="w-72" value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="1 maço/dia há 10 anos" /></Field>
        <Button variant="secondary" onClick={add}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((h) => (
            <li key={h.id} className="flex items-center gap-2 text-[13.5px]">
              <span><strong>{HABIT_LABELS[h.kind] ?? h.kind}:</strong> {h.detail}</span>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== h.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function VaccinesBlock({ list, onChange }: { list: Vaccination[]; onChange: (l: Vaccination[]) => void }) {
  const [vaccine, setVaccine] = useState('')
  const [date, setDate] = useState('')
  function add() {
    if (!vaccine.trim()) return
    onChange([...list, { id: randomId(), vaccine: vaccine.trim(), date: date || undefined }])
    setVaccine(''); setDate('')
  }
  return (
    <div>
      <span className="block text-[13px] font-semibold text-ink-900 mb-1">Vacinação</span>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Vacina"><Input className="w-56" value={vaccine} onChange={(e) => setVaccine(e.target.value)} placeholder="Influenza, dTpa…" /></Field>
        <Field label="Data"><Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Button variant="secondary" onClick={add}>Adicionar</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-2 space-y-1">
          {list.map((v) => (
            <li key={v.id} className="flex items-center gap-2 text-[13.5px]">
              <span>{v.vaccine}{v.date ? ` · ${v.date}` : ''}</span>
              <button type="button" className="text-[12px] text-danger-600" onClick={() => onChange(list.filter((x) => x.id !== v.id))}>remover</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
