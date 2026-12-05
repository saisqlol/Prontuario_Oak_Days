// Editor de consulta/evolução — auto-save local + lacre (append-only).
// Modo GO (anamnese/exame GO) e modo Geral (SOAP) — spec 05 §3.2, spec 07 §5.

import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Lock, Save } from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import type { EncounterBody, EncounterType, GeneralVitalSigns } from '../types'
import { computeImc } from '../clinical/calculators'
import { ENCOUNTER_TYPE_LABELS, PRESENTATION_LABELS, EDEMA_LABELS, MF_LABELS } from '../clinical/catalogs'
import { CID_GERAL, REVIEW_OF_SYSTEMS, PHYSICAL_EXAM_SECTIONS_GERAL } from '../clinical/catalogsGeral'
import { markDraftDirty, markDraftClean } from '../lib/draft'
import { Button, Card, EmptyState, Field, Input, Section, Select, TextArea, AlertBanner } from '../components/ui'
import { PatientHeader } from '../components/PatientHeader'

const GO_TYPES: EncounterType[] = ['gineco', 'pre_natal', 'puerperio', 'climaterio']

export default function Consultation() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const encParam = params.get('enc')
  const snap = useStore()
  const nav = useNavigate()

  const patient = snap.patients.find((p) => p.id === id)
  const existing = encParam ? snap.encounters.find((e) => e.id === encParam) : undefined
  const activeEpisode = snap.episodes.find((e) => e.patientId === id && !e.closed)
  const isGeral = patient?.mode === 'geral'

  const [body, setBody] = useState<EncounterBody>(
    existing?.body ?? {
      mode: patient?.mode ?? 'go',
      type: patient?.mode === 'geral' ? 'consulta_geral' : 'gineco',
      episodeId: activeEpisode?.id,
      vitals: {},
      diagnoses: [],
    },
  )
  const [diagnosisCid, setDiagnosisCid] = useState('')
  const [diagnosisDesc, setDiagnosisDesc] = useState('')
  const [encId, setEncId] = useState<string | null>(existing?.id ?? null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  const bodyRef = useRef(body)
  bodyRef.current = body
  const encIdRef = useRef(encId)
  encIdRef.current = encId
  const dirtyRef = useRef(false)
  const savingRef = useRef(false)

  function patch(p: Partial<EncounterBody>) {
    dirtyRef.current = true
    markDraftDirty()
    setBody((b) => ({ ...b, ...p }))
  }
  function patchVitals(p: Partial<EncounterBody['vitals']>) {
    dirtyRef.current = true
    markDraftDirty()
    setBody((b) => ({ ...b, vitals: { ...b.vitals, ...p } }))
  }
  function patchGeneralVitals(p: Partial<GeneralVitalSigns>) {
    dirtyRef.current = true
    markDraftDirty()
    setBody((b) => ({ ...b, generalVitals: { ...b.generalVitals, ...p } }))
  }

  // Auto-save local (debounce ~1s) — fecha a aba, a bateria ou cai o Wi-Fi: nada se perde.
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!dirtyRef.current || savingRef.current || !patient) return
      const p = patient
      dirtyRef.current = false
      savingRef.current = true
      try {
        if (encIdRef.current) {
          await pepStore.updateEncounterDraft(encIdRef.current, bodyRef.current)
        } else {
          const enc = await pepStore.createEncounter(p.id, bodyRef.current)
          encIdRef.current = enc.id
          setEncId(enc.id)
        }
        markDraftClean()
        setSavedAt(new Date())
      } catch {
        /* ignora erro de autosave; rascunho fica no estado local */
      } finally {
        savingRef.current = false
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [patient])

  if (!patient) return <EmptyState title="Paciente não encontrada" description="Volte à lista de pacientes." />

  const gv = body.generalVitals ?? {}
  const imc = gv.weightKg && gv.heightCm ? computeImc(gv.weightKg, gv.heightCm) : null
  const sys = gv.systolic
  const dia = gv.diastolic
  const paSevere = sys !== undefined && dia !== undefined && (sys >= 160 || dia >= 110)
  const paAlert = sys !== undefined && dia !== undefined && (sys >= 140 || dia >= 90)

  function addDiagnosis(definitive = false) {
    if (!diagnosisCid.trim() && !diagnosisDesc.trim()) return
    patch({ diagnoses: [...(body.diagnoses ?? []), { cid: diagnosisCid.trim(), description: diagnosisDesc.trim(), definitive }] })
    setDiagnosisCid('')
    setDiagnosisDesc('')
  }

  function toggleReviewSystem(system: string) {
    const cur = body.reviewOfSystems ?? []
    patch({ reviewOfSystems: cur.includes(system) ? cur.filter((s) => s !== system) : [...cur, system] })
  }

  function toggleProblem(p: string) {
    const cur = body.problemList ?? []
    patch({ problemList: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] })
  }

  const finalize = async () => {
    if (!encId) {
      const enc = await pepStore.createEncounter(patient.id, body)
      setEncId(enc.id)
      encIdRef.current = enc.id
      await pepStore.finalizeEncounter(enc.id)
    } else {
      await pepStore.updateEncounterDraft(encId, body)
      await pepStore.finalizeEncounter(encId)
    }
    markDraftClean()
    nav(`/pacientes/${id}`)
  }

  return (
    <div className="space-y-5">
      <PatientHeader patient={patient} activeEpisode={activeEpisode} />

      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-[20px] font-semibold">{isGeral ? 'Consulta — SOAP (Clínica Geral)' : 'Consulta — evolução'}</h1>
        <div className="flex items-center gap-2 text-[12.5px] text-ink-500">
          <Save className="w-4 h-4 text-success-600" />
          {savedAt ? `Salvo neste computador ${savedAt.toLocaleTimeString('pt-BR')}` : 'Auto-save local ativo'}
        </div>
      </div>

      {isGeral ? (
        <GeralSoap
          body={body}
          patch={patch}
          patchGeneralVitals={patchGeneralVitals}
          imc={imc}
          paSevere={paSevere}
          paAlert={paAlert}
          diagnosisCid={diagnosisCid}
          diagnosisDesc={diagnosisDesc}
          setDiagnosisCid={setDiagnosisCid}
          setDiagnosisDesc={setDiagnosisDesc}
          addDiagnosis={addDiagnosis}
          toggleReviewSystem={toggleReviewSystem}
          toggleProblem={toggleProblem}
          patientId={patient.id}
        />
      ) : (
        <GoForm
          body={body}
          patch={patch}
          patchVitals={patchVitals}
          imc={imc}
          paSevere={paSevere}
          paAlert={paAlert}
          diagnosisCid={diagnosisCid}
          diagnosisDesc={diagnosisDesc}
          setDiagnosisCid={setDiagnosisCid}
          setDiagnosisDesc={setDiagnosisDesc}
          addDiagnosis={addDiagnosis}
          snap={snap}
          patientId={patient.id}
        />
      )}

      <div className="flex gap-3 justify-end pb-8">
        <Button onClick={() => nav(`/pacientes/${id}`)}>Voltar</Button>
        <Button variant="primary" onClick={finalize}>
          <Lock className="w-4 h-4" /> Finalizar e lacrar (imutável)
        </Button>
      </div>
    </div>
  )
}

// ---------- Modo Geral — SOAP ----------

function GeralSoap(props: {
  body: EncounterBody
  patch: (p: Partial<EncounterBody>) => void
  patchGeneralVitals: (p: Partial<GeneralVitalSigns>) => void
  imc: ReturnType<typeof computeImc> | null
  paSevere: boolean
  paAlert: boolean
  diagnosisCid: string
  diagnosisDesc: string
  setDiagnosisCid: (v: string) => void
  setDiagnosisDesc: (v: string) => void
  addDiagnosis: (d?: boolean) => void
  toggleReviewSystem: (s: string) => void
  toggleProblem: (p: string) => void
  patientId: string
}) {
  const { body, patch, patchGeneralVitals, imc, paSevere, paAlert } = props
  const gv = body.generalVitals ?? {}
  const examValue = body.physicalExam ?? ''
  const appendSection = (s: string) => patch({ physicalExam: examValue ? `${examValue}\n${s}: ` : `${s}: ` })

  return (
    <>
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={!!body.telemedicine} onChange={(e) => patch({ telemedicine: e.target.checked })} />
            Telemedicina
          </label>
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={!!body.iaUsed} onChange={(e) => patch({ iaUsed: e.target.checked })} />
            Apoio de IA
          </label>
          <span className="text-[12.5px] text-ink-500">Registro sem exigência de RQE (exercício básico da medicina)</span>
        </div>
        {body.iaUsed && (
          <div className="mt-3">
            <AlertBanner tone="info">Uso de IA registrado como apoio à decisão (Res. CFM 2.454/2026) — a decisão final é da médica.</AlertBanner>
            <Input className="mt-2" placeholder="Ferramenta de IA (opcional)" value={body.iaTool ?? ''} onChange={(e) => patch({ iaTool: e.target.value })} />
          </div>
        )}
      </Card>

      <Section title="S — Subjetivo">
        <div className="space-y-3">
          <Field label="Queixa principal (QP)">
            <Input value={body.chiefComplaint ?? ''} onChange={(e) => patch({ chiefComplaint: e.target.value })} placeholder="Ex.: cefaleia, tosse, dor abdominal" />
          </Field>
          <Field label="História da moléstia atual (HMA)">
            <TextArea value={body.hpi ?? ''} onChange={(e) => patch({ hpi: e.target.value })} />
          </Field>
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">Revisão de sistemas (opcional)</span>
            <div className="flex flex-wrap gap-2">
              {REVIEW_OF_SYSTEMS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg border text-[13px] ${(body.reviewOfSystems ?? []).includes(s) ? 'bg-clinic-100 text-clinic-600 border-clinic-600/30' : 'bg-white text-ink-700 border-line'}`}
                  onClick={() => props.toggleReviewSystem(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="O — Objetivo">
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Vital label="PA sistólica" unit="mmHg" value={gv.systolic} onChange={(v) => patchGeneralVitals({ systolic: v })} alert={paAlert} />
            <Vital label="PA diastólica" unit="mmHg" value={gv.diastolic} onChange={(v) => patchGeneralVitals({ diastolic: v })} alert={paAlert} />
            <Vital label="FC" unit="bpm" value={gv.hr} onChange={(v) => patchGeneralVitals({ hr: v })} />
            <Vital label="FR" unit="irpm" value={gv.rr} onChange={(v) => patchGeneralVitals({ rr: v })} />
            <Vital label="Temperatura" unit="°C" value={gv.temperature} onChange={(v) => patchGeneralVitals({ temperature: v })} />
            <Vital label="Peso" unit="kg" value={gv.weightKg} onChange={(v) => patchGeneralVitals({ weightKg: v })} />
            <Vital label="Altura" unit="cm" value={gv.heightCm} onChange={(v) => patchGeneralVitals({ heightCm: v })} />
            <div>
              <span className="block text-[12.5px] font-medium text-ink-700 mb-1">IMC</span>
              <div className="min-h-[44px] flex items-center text-[15px] font-semibold tnum">{imc ? `${imc.imc} (${imc.label})` : '—'}</div>
            </div>
            <Vital label="SpO2" unit="%" value={gv.spo2} onChange={(v) => patchGeneralVitals({ spo2: v })} />
            <Vital label="Glicemia capilar" unit="mg/dL" value={gv.capillaryGlucose} onChange={(v) => patchGeneralVitals({ capillaryGlucose: v })} />
            <Field label="Dor (0–10)">
              <Input type="number" min={0} max={10} value={gv.pain ?? ''} onChange={(e) => patchGeneralVitals({ pain: e.target.value === '' ? undefined : Number(e.target.value) })} />
            </Field>
          </div>

          {paSevere && <AlertBanner tone="danger">PA ≥ 160/110 mmHg — reavaliar (alerta, não diagnóstico).</AlertBanner>}
          {paAlert && !paSevere && <AlertBanner tone="warning">PA ≥ 140/90 mmHg — considere reavaliação.</AlertBanner>}

          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">Exame físico por aparelhos</span>
            <div className="flex flex-wrap gap-2 mb-2">
              {PHYSICAL_EXAM_SECTIONS_GERAL.map((s) => (
                <button key={s} type="button" className="px-2.5 py-1 rounded-lg bg-subtle text-[12.5px] hover:bg-clinic-100" onClick={() => appendSection(s)}>
                  + {s}
                </button>
              ))}
            </div>
            <TextArea value={body.physicalExam ?? ''} onChange={(e) => patch({ physicalExam: e.target.value })} />
          </div>
        </div>
      </Section>

      <Section title="A — Avaliação">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="CID-10">
              <Input list="cid-geral-list" className="w-36" value={props.diagnosisCid} onChange={(e) => props.setDiagnosisCid(e.target.value)} placeholder="I10" />
            </Field>
            <Field label="Descrição">
              <Input className="w-64" value={props.diagnosisDesc} onChange={(e) => props.setDiagnosisDesc(e.target.value)} placeholder="Hipertensão essencial" />
            </Field>
            <Button variant="secondary" onClick={() => props.addDiagnosis(false)}>Adicionar</Button>
            <Button variant="ghost" onClick={() => props.addDiagnosis(true)}>Adicionar definitiva</Button>
            <datalist id="cid-geral-list">
              {CID_GERAL.map((c) => <option key={c.cid} value={c.cid}>{c.description}</option>)}
            </datalist>
          </div>
          {(body.diagnoses ?? []).length > 0 && (
            <ul className="space-y-1">
              {body.diagnoses!.map((d, i) => (
                <li key={i} className="flex items-center gap-2 text-[14px]">
                  <span className="font-mono text-[13px] bg-subtle rounded px-2 py-0.5">{d.cid || '—'}</span>
                  <span>{d.description}{d.definitive ? ' (definitiva)' : ''}</span>
                  <button type="button" className="text-danger-600 text-[12.5px]" onClick={() => patch({ diagnoses: body.diagnoses!.filter((_, j) => j !== i) })}>remover</button>
                </li>
              ))}
            </ul>
          )}
          <Field label="Lista de problemas ativos">
            <Input value={(body.problemList ?? []).join(', ')} onChange={(e) => patch({ problemList: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} placeholder="Separe por vírgula (ex.: HAS, DM2)" />
          </Field>
        </div>
      </Section>

      <Section title="P — Plano">
        <div className="space-y-3">
          <Field label="Conduta"><TextArea value={body.conduct ?? ''} onChange={(e) => patch({ conduct: e.target.value })} /></Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Retorno"><Input value={body.followUp ?? ''} onChange={(e) => patch({ followUp: e.target.value })} placeholder="Em 30 dias" /></Field>
            <Field label="Encaminhamento"><Input value={body.referral ?? ''} onChange={(e) => patch({ referral: e.target.value })} placeholder="Cardiologia" /></Field>
          </div>
        </div>
      </Section>
    </>
  )
}

// ---------- Modo GO (fluxo existente) ----------

function GoForm(props: {
  body: EncounterBody
  patch: (p: Partial<EncounterBody>) => void
  patchVitals: (p: Partial<EncounterBody['vitals']>) => void
  imc: ReturnType<typeof computeImc> | null
  paSevere: boolean
  paAlert: boolean
  diagnosisCid: string
  diagnosisDesc: string
  setDiagnosisCid: (v: string) => void
  setDiagnosisDesc: (v: string) => void
  addDiagnosis: (d?: boolean) => void
  snap: ReturnType<typeof useStore>
  patientId: string
}) {
  const { body, patch, patchVitals, imc, paSevere, paAlert, snap, patientId } = props
  return (
    <>
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Tipo de atendimento" required>
            <Select value={body.type} onChange={(e) => patch({ type: e.target.value as EncounterType })}>
              {GO_TYPES.map((t) => <option key={t} value={t}>{ENCOUNTER_TYPE_LABELS[t]}</option>)}
            </Select>
          </Field>
          <Field label="Episódio gestacional">
            <Select value={body.episodeId ?? ''} onChange={(e) => patch({ episodeId: e.target.value || undefined })}>
              <option value="">— nenhum —</option>
              {snap.episodes.filter((e) => e.patientId === patientId).map((e) => (
                <option key={e.id} value={e.id}>DUM {e.dum}{e.closed ? ' (encerrada)' : ''}</option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end gap-4 min-h-[44px]">
            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={!!body.telemedicine} onChange={(e) => patch({ telemedicine: e.target.checked })} />
              Telemedicina
            </label>
            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={!!body.iaUsed} onChange={(e) => patch({ iaUsed: e.target.checked })} />
              Apoio de IA
            </label>
          </div>
        </div>
        {body.iaUsed && (
          <div className="mt-3">
            <AlertBanner tone="info">Uso de IA registrado como apoio à decisão (Res. CFM 2.454/2026) — a decisão final é da médica.</AlertBanner>
            <Input className="mt-2" placeholder="Ferramenta de IA (opcional)" value={body.iaTool ?? ''} onChange={(e) => patch({ iaTool: e.target.value })} />
          </div>
        )}
      </Card>

      <Section title="Anamnese">
        <div className="space-y-3">
          <Field label="Queixa principal (QP)">
            <Input value={body.chiefComplaint ?? ''} onChange={(e) => patch({ chiefComplaint: e.target.value })} placeholder="Ex.: sangramento, dor pélvica, retorno de rotina" />
          </Field>
          <Field label="História da moléstia atual (HMA)">
            <TextArea value={body.hpi ?? ''} onChange={(e) => patch({ hpi: e.target.value })} />
          </Field>
          <Field label="História ginecológica/obstétrica e antecedentes">
            <TextArea value={body.anamnesis ?? ''} onChange={(e) => patch({ anamnesis: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Exame físico">
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Vital label="PA sistólica" unit="mmHg" value={body.vitals.systolic} onChange={(v) => patchVitals({ systolic: v })} alert={paAlert} />
            <Vital label="PA diastólica" unit="mmHg" value={body.vitals.diastolic} onChange={(v) => patchVitals({ diastolic: v })} alert={paAlert} />
            <Vital label="FC" unit="bpm" value={body.vitals.hr} onChange={(v) => patchVitals({ hr: v })} />
            <Vital label="FR" unit="irpm" value={body.vitals.rr} onChange={(v) => patchVitals({ rr: v })} />
            <Vital label="Temperatura" unit="°C" value={body.vitals.temperature} onChange={(v) => patchVitals({ temperature: v })} />
            <Vital label="Peso" unit="kg" value={body.vitals.weightKg} onChange={(v) => patchVitals({ weightKg: v })} />
            <Vital label="Altura" unit="cm" value={body.vitals.heightCm} onChange={(v) => patchVitals({ heightCm: v })} />
            <div>
              <span className="block text-[12.5px] font-medium text-ink-700 mb-1">IMC</span>
              <div className="min-h-[44px] flex items-center text-[15px] font-semibold tnum">{imc ? `${imc.imc} (${imc.label})` : '—'}</div>
            </div>
          </div>

          {paSevere && <AlertBanner tone="danger">PA ≥ 160/110 mmHg — reavaliar (alerta, não diagnóstico).</AlertBanner>}
          {paAlert && !paSevere && <AlertBanner tone="warning">PA ≥ 140/90 mmHg — considere reavaliação e proteinúria.</AlertBanner>}

          {(body.type === 'pre_natal' || body.type === 'puerperio') && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Vital label="Altura uterina" unit="cm" value={body.vitals.auCm} onChange={(v) => patchVitals({ auCm: v })} />
              <Vital label="BCF" unit="bpm" value={body.vitals.bcf} onChange={(v) => patchVitals({ bcf: v })} />
              <Field label="Movimentação fetal">
                <Select value={body.vitals.mf ?? ''} onChange={(e) => patchVitals({ mf: e.target.value as EncounterBody['vitals']['mf'] })}>
                  <option value="">—</option>
                  {Object.entries(MF_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
              <Field label="Apresentação">
                <Select value={body.vitals.presentation ?? ''} onChange={(e) => patchVitals({ presentation: e.target.value as EncounterBody['vitals']['presentation'] })}>
                  <option value="">—</option>
                  {Object.entries(PRESENTATION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
              <Field label="Edema">
                <Select value={body.vitals.edema ?? ''} onChange={(e) => patchVitals({ edema: e.target.value as EncounterBody['vitals']['edema'] })}>
                  <option value="">—</option>
                  {Object.entries(EDEMA_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
            </div>
          )}

          <Field label="Exame ginecológico / mamas (espéculo, toque, inspeção)">
            <TextArea value={body.physicalExam ?? ''} onChange={(e) => patch({ physicalExam: e.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Hipóteses diagnósticas (CID) e conduta">
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="CID"><Input className="w-36" value={props.diagnosisCid} onChange={(e) => props.setDiagnosisCid(e.target.value)} placeholder="O80" /></Field>
            <Field label="Descrição"><Input className="w-56" value={props.diagnosisDesc} onChange={(e) => props.setDiagnosisDesc(e.target.value)} placeholder="Parto único espontâneo" /></Field>
            <Button variant="secondary" onClick={() => props.addDiagnosis(false)}>Adicionar</Button>
          </div>
          {(body.diagnoses ?? []).length > 0 && (
            <ul className="space-y-1">
              {body.diagnoses!.map((d, i) => (
                <li key={i} className="flex items-center gap-2 text-[14px]">
                  <span className="font-mono text-[13px] bg-subtle rounded px-2 py-0.5">{d.cid || '—'}</span>
                  <span>{d.description}</span>
                  <button type="button" className="text-danger-600 text-[12.5px]" onClick={() => patch({ diagnoses: body.diagnoses!.filter((_, j) => j !== i) })}>remover</button>
                </li>
              ))}
            </ul>
          )}
          <Field label="Conduta"><TextArea value={body.conduct ?? ''} onChange={(e) => patch({ conduct: e.target.value })} /></Field>
        </div>
      </Section>
    </>
  )
}

function Vital({ label, unit, value, onChange, alert }: { label: string; unit: string; value?: number; onChange: (v: number | undefined) => void; alert?: boolean }) {
  return (
    <Field label={`${label} (${unit})`}>
      <Input
        type="number"
        className={alert ? 'border-terracotta-500 bg-terracotta-100/40' : ''}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        inputMode="decimal"
      />
    </Field>
  )
}
