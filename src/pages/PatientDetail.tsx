// Ficha da paciente: cabeçalho 3s + gestação + linha do tempo + ações.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Activity, Baby, ClipboardPlus, FileText, Paperclip, PlusCircle, FileDown, Lock, Pencil, StickyNote,
} from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import type { Attachment, Encounter, GestationalEpisode, MedicalDocument, Patient } from '../types'
import { formatDate, formatDateTime, formatBytes } from '../lib/utils'
import { ENCOUNTER_TYPE_LABELS, ATTACHMENT_TYPE_LABELS, DOCUMENT_KIND_LABELS } from '../clinical/catalogs'
import { PatientHeader } from '../components/PatientHeader'
import { Button, Card, EmptyState, Field, Input, Modal, Select, Section, SignStatusBadge, TextArea, useToast } from '../components/ui'
import { generateDocumentPdf, downloadPdf } from '../documents/pdf'
import { buildDocumentText } from '../documents/documentFactory'

export default function PatientDetail() {
  const { id } = useParams()
  const snap = useStore()
  const nav = useNavigate()
  const [toast, showToast] = useToast()

  const patient = snap.patients.find((p) => p.id === id)
  const episodes = snap.episodes.filter((e) => e.patientId === id)
  const activeEpisode = episodes.find((e) => !e.closed)
  const encounters = snap.encounters.filter((e) => e.patientId === id)
  const documents = snap.documents.filter((d) => d.patientId === id)
  const attachments = snap.attachments.filter((a) => a.patientId === id)
  const addendums = snap.addendums.filter((a) => a.patientId === id)

  const [episodeModal, setEpisodeModal] = useState<'new' | 'correct' | 'close' | null>(null)
  const [copyModal, setCopyModal] = useState(false)
  const [addendumTarget, setAddendumTarget] = useState<Encounter | null>(null)

  // Registra acesso (auditoria de leitura) ao abrir a ficha
  useEffect(() => {
    if (patient) void pepStore.recordAccess(patient.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.id])

  const timeline = useMemo(
    () =>
      [
        ...encounters.map((e) => ({ kind: 'encounter' as const, at: e.recordedAt, data: e })),
        ...documents.map((d) => ({ kind: 'document' as const, at: d.recordedAt, data: d })),
        ...attachments.map((a) => ({ kind: 'attachment' as const, at: a.recordedAt, data: a })),
        ...addendums.map((a) => ({ kind: 'addendum' as const, at: a.recordedAt, data: a })),
      ].sort((a, b) => b.at.localeCompare(a.at)),
    [encounters, documents, attachments, addendums],
  )

  if (!patient || !snap.profile) {
    return <EmptyState title="Paciente não encontrada" description="Ela pode ter sido removida ou o cofre está bloqueado." />
  }

  const exportCopy = async () => {
    const json = await pepStore.exportPatientCopy(patient.id)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `copia-prontuario-${patient.legal.name.replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
    setCopyModal(false)
    showToast('Cópia emitida e registrada na trilha de auditoria')
  }

  const downloadDoc = async (doc: MedicalDocument) => {
    try {
      const bytes = await pepStore.getSignedPdf(doc.id)
      downloadPdf(bytes, `documento-${doc.body.kind}-${doc.recordedAt.slice(0, 10)}.pdf`)
    } catch {
      // assinatura ainda não gerada → gera o PDF atual (sem assinatura embutida)
      const bytes = generateDocumentPdf({ doc, patient, profile: snap.profile! })
      downloadPdf(bytes, `rascunho-${doc.body.kind}-${doc.recordedAt.slice(0, 10)}.pdf`)
    }
  }

  return (
    <div className="space-y-6">
      <PatientHeader patient={patient} activeEpisode={activeEpisode} />

      {/* Gestação (somente modo GO) */}
      {patient.mode !== 'geral' && (
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[16px] font-semibold flex items-center gap-2">
            <Baby className="w-5 h-5 text-lavanda-500" /> Episódios gestacionais
          </h2>
          {!activeEpisode && patient.go.goStatus !== 'puerperio' && (
            <Button variant="secondary" onClick={() => setEpisodeModal('new')}>
              <PlusCircle className="w-4 h-4" /> Iniciar gestação
            </Button>
          )}
        </div>
        {episodes.length === 0 ? (
          <p className="text-[13.5px] text-ink-500">Nenhum episódio gestacional registrado.</p>
        ) : (
          <ul className="space-y-2">
            {episodes.map((ep) => (
              <li key={ep.id} className="flex flex-wrap items-center justify-between gap-2 bg-subtle rounded-lg px-4 py-2">
                <div className="text-[14px]">
                  <span className="font-semibold">DUM {formatDate(ep.dum)}</span>
                  {ep.correctedDum && <span className="text-ink-500"> · corrigida {formatDate(ep.correctedDum)}</span>}
                  {ep.risk === 'alto_risco' && <span className="text-danger-600 font-semibold"> · alto risco</span>}
                  {ep.rhNegative && <span className="text-terracotta-500 font-semibold"> · Rh-</span>}
                </div>
                <div className="flex gap-2">
                  {!ep.closed && (
                    <>
                      <Button variant="ghost" onClick={() => setEpisodeModal('correct')}>Corrigir IG</Button>
                      <Button variant="ghost" onClick={() => setEpisodeModal('close')}>Registrar parto</Button>
                    </>
                  )}
                  {ep.closed && <span className="text-[13px] text-ink-500">Encerrada {formatDate(ep.closedAt ?? '')}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      )}

      {/* Ações rápidas */}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => nav(`/pacientes/${id}/consulta`)}>
          <ClipboardPlus className="w-4 h-4" /> Nova consulta
        </Button>
        <Button onClick={() => nav(`/pacientes/${id}/documentos?tipo=prescricao`)}>
          <FileText className="w-4 h-4" /> Prescrição
        </Button>
        <Button onClick={() => nav(`/pacientes/${id}/documentos?tipo=atestado`)}>
          <StickyNote className="w-4 h-4" /> Atestado
        </Button>
        <Button onClick={() => nav(`/pacientes/${id}/documentos?tipo=solicitacao_exame`)}>
          <Activity className="w-4 h-4" /> Exames
        </Button>
        <Button onClick={() => setCopyModal(true)}>
          <FileDown className="w-4 h-4" /> Emitir cópia
        </Button>
        <Button onClick={() => nav(`/pacientes/${id}/editar`)}>
          <Pencil className="w-4 h-4" /> Editar paciente
        </Button>
      </div>

      {/* Linha do tempo */}
      <div>
        <h2 className="text-[16px] font-semibold mb-3 flex items-center gap-2">
          Linha do tempo clínica
        </h2>
        {timeline.length === 0 ? (
          <Card>
            <EmptyState title="Sem registros ainda" description="Inicie uma consulta ou emita um documento." />
          </Card>
        ) : (
          <ol className="space-y-3">
            {timeline.map((item) => {
              if (item.kind === 'encounter') {
                const e = item.data as Encounter
                const v = e.body.vitals
                const sum = [
                  e.body.type === 'pre_natal' && v.auCm ? `AU ${v.auCm}cm` : '',
                  v.bcf ? `BCF ${v.bcf}` : '',
                  v.systolic ? `PA ${v.systolic}/${v.diastolic}` : '',
                ].filter(Boolean).join(' · ')
                return (
                  <li key={e.id}>
                    <Card className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold">
                            Consulta — {ENCOUNTER_TYPE_LABELS[e.body.type] ?? e.body.type}
                            {e.status === 'draft' ? ' (rascunho)' : ''}
                          </p>
                          <p className="text-[12.5px] text-ink-500">
                            {formatDateTime(e.recordedAt)} · {e.author.name} {e.author.crm}
                          </p>
                          {sum && <p className="text-[13.5px] text-ink-700 tnum mt-1">{sum}</p>}
                          {e.body.chiefComplaint && <p className="text-[13.5px] text-ink-700 mt-1">QP: {e.body.chiefComplaint}</p>}
                          {e.body.conduct && <p className="text-[13.5px] text-ink-700 mt-1">Conduta: {e.body.conduct}</p>}
                          {e.body.iaUsed && (
                            <p className="text-[12.5px] text-lavanda-500 mt-1">Apoio de IA registrado — decisão final da médica</p>
                          )}
                          {e.body.telemedicine && (
                            <p className="text-[12.5px] text-lavanda-500 mt-1">Emitido em modalidade de telemedicina</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          {e.status === 'finalized' ? (
                            <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-success-600">
                              <Lock className="w-4 h-4" /> Lacrada (imutável)
                            </span>
                          ) : (
                            <Button variant="secondary" onClick={() => nav(`/pacientes/${id}/consulta?enc=${e.id}`)}>
                              Continuar
                            </Button>
                          )}
                        </div>
                      </div>
                      {e.status === 'finalized' && (
                        <div className="mt-3">
                          <Button variant="ghost" onClick={() => setAddendumTarget(e)}>
                            <StickyNote className="w-4 h-4" /> Adendo / errata
                          </Button>
                        </div>
                      )}
                    </Card>
                  </li>
                )
              }
              if (item.kind === 'document') {
                const d = item.data as MedicalDocument
                return (
                  <li key={d.id}>
                    <Card className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold">
                            {DOCUMENT_KIND_LABELS[d.body.kind] ?? d.body.kind}: {d.body.title}
                          </p>
                          <p className="text-[12.5px] text-ink-500">
                            {formatDateTime(d.recordedAt)} · {d.author.name} {d.author.crm}
                          </p>
                          <pre className="text-[13px] text-ink-700 whitespace-pre-wrap font-sans mt-1 max-h-28 overflow-auto">
                            {buildDocumentText({ doc: d, patient, profile: snap.profile! })}
                          </pre>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <SignStatusBadge status={d.status === 'signed' ? 'signed' : 'pending'} timestamp={d.signedAt} real={d.signInfo?.real} />
                          <Button variant="ghost" onClick={() => downloadDoc(d)}>
                            <FileDown className="w-4 h-4" /> PDF
                          </Button>
                          {d.status !== 'signed' && (
                            <Button variant="primary" onClick={() => signDoc(d.id)}>
                              Assinar
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  </li>
                )
              }
              if (item.kind === 'attachment') {
                const a = item.data as Attachment
                return (
                  <li key={a.id}>
                    <Card className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Paperclip className="w-5 h-5 text-ink-500 mt-0.5" />
                          <div>
                            <p className="text-[14px] font-semibold">
                              Anexo — {ATTACHMENT_TYPE_LABELS[a.type] ?? a.type}: {a.fileName}
                            </p>
                            <p className="text-[12.5px] text-ink-500">
                              {formatDateTime(a.recordedAt)} · {a.actor.name} {a.actor.crm} · {formatBytes(a.sizeBytes)}
                              {a.examDate && ` · exame em ${formatDate(a.examDate)}`}
                            </p>
                          </div>
                        </div>
                        <Button variant="ghost" onClick={() => viewAttachment(a)}>
                          <FileDown className="w-4 h-4" /> Abrir
                        </Button>
                      </div>
                    </Card>
                  </li>
                )
              }
              const ad = item.data as { id: string; targetEncounterId: string; note: string; recordedAt: string; author: { name: string; crm: string } }
              return (
                <li key={ad.id}>
                  <Card className="p-4 bg-lavanda-100/40 border-lavanda-500/30">
                    <p className="text-[12.5px] text-lavanda-500 font-semibold">
                      ADENDO/ERRATA · {formatDateTime(ad.recordedAt)} · {ad.author.name} {ad.author.crm}
                    </p>
                    <p className="text-[14px] text-ink-900 mt-1">{ad.note}</p>
                  </Card>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {/* Upload de anexo */}
      <AttachmentDropzone patientId={patient.id} episodeId={activeEpisode?.id} onDone={(m) => showToast(m)} />

      <EpisodeModals state={episodeModal} setState={setEpisodeModal} patient={patient} episode={activeEpisode} />

      <Modal
        open={copyModal}
        title="Emitir cópia do prontuário"
        onClose={() => setCopyModal(false)}
        footer={
          <>
            <Button onClick={() => setCopyModal(false)}>Cancelar</Button>
            <Button variant="primary" onClick={exportCopy}>Confirmar identidade e emitir</Button>
          </>
        }
      >
        <p className="text-[14px] text-ink-700">
          Confirme a identidade do solicitante (paciente ou representante com documento com foto + CPF).
          A emissão será <strong>registrada na trilha de auditoria</strong> (LGPD, art. 18).
        </p>
      </Modal>

      <Modal
        open={!!addendumTarget}
        title="Adendo / errata (correção sem apagar o original)"
        onClose={() => setAddendumTarget(null)}
        footer={<AdendumForm target={addendumTarget} patientId={patient.id} onClose={() => setAddendumTarget(null)} onDone={(m) => showToast(m)} />}
      >
        <p className="text-[14px] text-ink-700">
          O registro original permanece <strong>íntegro e imutável</strong>. O adendo aponta a correção e fica vinculado a ele.
        </p>
      </Modal>
    </div>
  )
}

async function signDoc(id: string) {
  try {
    await pepStore.signDocument(id)
  } catch (e) {
    alert(e instanceof Error ? e.message : 'Erro ao assinar')
  }
}

async function viewAttachment(a: Attachment) {
  try {
    const { data, mimeType } = await pepStore.getAttachmentBlob(a.id)
    const url = URL.createObjectURL(new Blob([data], { type: mimeType }))
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (e) {
    alert(e instanceof Error ? e.message : 'Erro ao abrir anexo')
  }
}

function AdendumForm({
  target, patientId, onClose, onDone,
}: {
  target: Encounter | null; patientId: string; onClose: () => void; onDone: (m: string) => void
}) {
  const [note, setNote] = useState('')
  async function submit() {
    if (!target) return
    await pepStore.addAddendum(patientId, target.id, note)
    onDone('Adendo registrado')
    onClose()
  }
  return (
    <>
      <Button onClick={onClose}>Cancelar</Button>
      <Button variant="primary" disabled={!note.trim()} onClick={submit}>Registrar adendo</Button>
    </>
  )
}

function AttachmentDropzone({
  patientId, episodeId, onDone,
}: {
  patientId: string; episodeId?: string; onDone: (m: string) => void
}) {
  const [type, setType] = useState<Attachment['type']>('documento')
  const [examDate, setExamDate] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    await pepStore.addAttachment(patientId, episodeId, type, examDate || undefined, file)
    onDone('Anexo criptografado e vinculado ao prontuário')
    e.target.value = ''
  }
  return (
    <Card className="p-4">
      <h2 className="text-[16px] font-semibold mb-3 flex items-center gap-2">
        <Paperclip className="w-5 h-5" /> Anexar exame/imagem/documento
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tipo">
          <Select value={type} onChange={(e) => setType(e.target.value as Attachment['type'])}>
            {Object.entries(ATTACHMENT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </Field>
        <Field label="Data do exame (opcional)">
          <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </Field>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Paperclip className="w-4 h-4" /> Selecionar arquivo
        </Button>
        <input ref={fileRef} type="file" className="hidden" onChange={onFile} />
      </div>
      <p className="text-[12.5px] text-ink-500 mt-2">
        O arquivo é <strong>criptografado no dispositivo (AES-256-GCM)</strong> antes de ser armazenado — reprodução integral, sem perda.
      </p>
    </Card>
  )
}

function EpisodeModals({
  state, setState, patient, episode,
}: {
  state: 'new' | 'correct' | 'close' | null
  setState: (s: 'new' | 'correct' | 'close' | null) => void
  patient: Patient
  episode?: GestationalEpisode
}) {
  const [dum, setDum] = useState('')
  const [risk, setRisk] = useState<'habitual' | 'alto_risco'>('habitual')
  const [riskFactor, setRiskFactor] = useState('')
  const [bloodType, setBloodType] = useState('')
  const [rhNegative, setRhNegative] = useState(false)
  const [correctedDum, setCorrectedDum] = useState('')
  const [note, setNote] = useState('')
  const [route, setRoute] = useState<'vaginal' | 'cesarea' | 'forceps' | 'vacuo'>('vaginal')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [newbornWeight, setNewbornWeight] = useState('')
  const [apgar1, setApgar1] = useState('')
  const [apgar5, setApgar5] = useState('')

  async function submitNew() {
    await pepStore.createEpisode(patient.id, { dum, risk, riskFactor, bloodType, rhNegative })
    setState(null)
  }
  async function submitCorrect() {
    if (!episode) return
    await pepStore.correctEpisode(episode.id, correctedDum, note)
    setState(null)
  }
  async function submitClose() {
    if (!episode) return
    await pepStore.closeEpisode(episode.id, {
      date: deliveryDate,
      route,
      newborn: {
        weightG: newbornWeight ? Number(newbornWeight) : undefined,
        apgar1: apgar1 ? Number(apgar1) : undefined,
        apgar5: apgar5 ? Number(apgar5) : undefined,
      },
    })
    setState(null)
  }

  return (
    <>
      <Modal
        open={state === 'new'}
        title="Iniciar episódio gestacional"
        onClose={() => setState(null)}
        footer={<><Button onClick={() => setState(null)}>Cancelar</Button><Button variant="primary" disabled={!dum} onClick={submitNew}>Iniciar gestação</Button></>}
      >
        <div className="space-y-3">
          <Field label="DUM (data da última menstruação)" required>
            <Input type="date" value={dum} onChange={(e) => setDum(e.target.value)} />
          </Field>
          <Field label="Risco gestacional">
            <Select value={risk} onChange={(e) => setRisk(e.target.value as 'habitual' | 'alto_risco')}>
              <option value="habitual">Habitual</option>
              <option value="alto_risco">Alto risco</option>
            </Select>
          </Field>
          {risk === 'alto_risco' && (
            <Field label="Fator de risco">
              <Input value={riskFactor} onChange={(e) => setRiskFactor(e.target.value)} placeholder="Ex.: DMG, hipertensão, gemelar" />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo sanguíneo">
              <Input value={bloodType} onChange={(e) => setBloodType(e.target.value)} placeholder="A, B, AB, O" />
            </Field>
            <Field label="Fator Rh negativo">
              <div className="flex items-center gap-2 min-h-[44px]">
                <input type="checkbox" checked={rhNegative} onChange={(e) => setRhNegative(e.target.checked)} />
                <span className="text-[14px]">Rh(-)</span>
              </div>
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={state === 'correct'}
        title="Corrigir IG por USG"
        onClose={() => setState(null)}
        footer={<><Button onClick={() => setState(null)}>Cancelar</Button><Button variant="primary" disabled={!correctedDum} onClick={submitCorrect}>Corrigir</Button></>}
      >
        <div className="space-y-3">
          <Field label="DUM corrigida pelo USG" required>
            <Input type="date" value={correctedDum} onChange={(e) => setCorrectedDum(e.target.value)} />
          </Field>
          <Field label="Critério / nota (fica auditado)">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: 1º USG (CCN) em dd/mm/aaaa — diferença > 7 dias" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={state === 'close'}
        title="Registrar parto (encerra o episódio)"
        onClose={() => setState(null)}
        footer={<><Button onClick={() => setState(null)}>Cancelar</Button><Button variant="primary" disabled={!deliveryDate} onClick={submitClose}>Registrar parto</Button></>}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data do parto" required>
              <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
            </Field>
            <Field label="Via de parto">
              <Select value={route} onChange={(e) => setRoute(e.target.value as typeof route)}>
                <option value="vaginal">Vaginal</option>
                <option value="cesarea">Cesárea</option>
                <option value="forceps">Fórceps</option>
                <option value="vacuo">Vácuo</option>
              </Select>
            </Field>
            <Field label="Peso do RN (g)">
              <Input type="number" value={newbornWeight} onChange={(e) => setNewbornWeight(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Apgar 1'"><Input type="number" value={apgar1} onChange={(e) => setApgar1(e.target.value)} /></Field>
              <Field label="Apgar 5'"><Input type="number" value={apgar5} onChange={(e) => setApgar5(e.target.value)} /></Field>
            </div>
          </div>
        </div>
      </Modal>
    </>
  )
}
