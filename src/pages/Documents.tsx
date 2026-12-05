// Documentos: prescrição, solicitação de exame e atestados + assinatura ICP-Brasil.

import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FileText, FileDown } from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import type { DocumentBody, DocumentKind, MedicalDocument } from '../types'
import { formatDateTime } from '../lib/utils'
import { DOCUMENT_KIND_LABELS, EXAM_CATALOG, PRESCRIPTION_TEMPLATES, CERTIFICATE_TEMPLATES } from '../clinical/catalogs'
import { EXAM_CATALOG_GERAL, PRESCRIPTION_TEMPLATES_GERAL, CERTIFICATE_TEMPLATES_GERAL } from '../clinical/catalogsGeral'
import { buildDocumentText } from '../documents/documentFactory'
import { generateDocumentPdf, downloadPdf } from '../documents/pdf'
import { Button, Card, EmptyState, Field, Input, Modal, Select, SignStatusBadge, TextArea, useToast } from '../components/ui'

export default function Documents() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const snap = useStore()
  const nav = useNavigate()
  const [toast, showToast] = useToast()

  const patient = snap.patients.find((p) => p.id === id)
  const documents = snap.documents.filter((d) => d.patientId === id)
  const tipo = (params.get('tipo') as DocumentKind) || null

  const [kind, setKind] = useState<DocumentKind | null>(tipo)
  const [reviewDoc, setReviewDoc] = useState<MedicalDocument | null>(null)

  useEffect(() => {
    if (tipo) setKind(tipo)
  }, [tipo])

  if (!patient || !snap.profile) {
    return <EmptyState title="Paciente não encontrada" description="Volte à lista de pacientes." />
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-[22px] font-bold">Documentos — {patient.legal.name}</h1>
        <Button onClick={() => nav(`/pacientes/${id}`)}>Voltar à ficha</Button>
      </div>

      {!kind ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setKind('prescricao')}>Nova prescrição</Button>
            <Button onClick={() => setKind('solicitacao_exame')}>Solicitação de exame</Button>
            <Button onClick={() => setKind('atestado')}>Atestado</Button>
            <Button onClick={() => setKind('relatorio')}>Relatório</Button>
            <Button onClick={() => setKind('declaracao')}>Declaração</Button>
          </div>
          <DocList documents={documents} patient={patient} profile={snap.profile} onSign={(d) => setReviewDoc(d)} onToast={showToast} />
        </>
      ) : (
        <DocumentEditor
          kind={kind}
          patientId={patient.id}
          mode={patient.mode}
          profile={snap.profile}
          episodeId={snap.episodes.find((e) => e.patientId === id && !e.closed)?.id}
          onCancel={() => { setKind(null); nav(`/pacientes/${id}/documentos`) }}
          onCreated={(d) => setReviewDoc(d)}
        />
      )}

      {reviewDoc && patient && snap.profile && (
        <SignReviewModal
          doc={reviewDoc}
          patient={patient}
          profile={snap.profile}
          onClose={() => setReviewDoc(null)}
          onSigned={() => {
            setReviewDoc(null)
            setKind(null)
            showToast('Documento assinado (fluxo ICP-Brasil)')
          }}
        />
      )}
    </div>
  )
}

function DocList({
  documents, patient, profile, onSign, onToast,
}: {
  documents: MedicalDocument[]
  patient: import('../types').Patient
  profile: import('../types').DoctorProfile
  onSign: (d: MedicalDocument) => void
  onToast: (m: string) => void
}) {
  if (documents.length === 0) {
    return (
      <Card>
        <EmptyState title="Nenhum documento" description="Emita uma prescrição, solicitação de exame ou atestado." />
      </Card>
    )
  }
  return (
    <ul className="space-y-2">
      {documents.map((d) => (
        <li key={d.id}>
          <Card className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold">{DOCUMENT_KIND_LABELS[d.body.kind]}: {d.body.title}</p>
                <p className="text-[12.5px] text-ink-500">{formatDateTime(d.recordedAt)} · {d.author.name} {d.author.crm}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <SignStatusBadge status={d.status === 'signed' ? 'signed' : 'pending'} timestamp={d.signedAt} real={d.signInfo?.real} />
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const bytes = generateDocumentPdf({ doc: d, patient, profile })
                      downloadPdf(bytes, `documento-${d.body.kind}-${d.recordedAt.slice(0, 10)}.pdf`)
                    }}
                  >
                    <FileDown className="w-4 h-4" /> PDF
                  </Button>
                  {d.status !== 'signed' && <Button onClick={() => onSign(d)}>Assinar</Button>}
                </div>
              </div>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  )
}

function DocumentEditor({
  kind, patientId, mode, profile, episodeId, onCancel, onCreated,
}: {
  kind: DocumentKind
  patientId: string
  mode: import('../types').Mode
  profile: import('../types').DoctorProfile
  episodeId?: string
  onCancel: () => void
  onCreated: (d: MedicalDocument) => void
}) {
  const isGeral = mode === 'geral'
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [prescriptionType, setPrescriptionType] = useState<'comum' | 'controlada' | 'antimicrobiana'>('comum')
  const [telemedicine, setTelemedicine] = useState(false)
  const [selectedExams, setSelectedExams] = useState<string[]>([])
  const [justification, setJustification] = useState('')
  const [days, setDays] = useState('')

  const label = DOCUMENT_KIND_LABELS[kind]

  function applyPrescriptionTemplate(t: { name: string; content: string }) {
    setTitle(t.name)
    setContent(t.content)
  }

  function applyCertificateTemplate(t: { name: string; kind: DocumentKind }) {
    setTitle(t.name)
  }

  function toggleExam(exam: string) {
    setSelectedExams((s) => (s.includes(exam) ? s.filter((x) => x !== exam) : [...s, exam]))
  }

  async function create() {
    let body: DocumentBody
    if (kind === 'solicitacao_exame') {
      body = {
        kind, title: title || 'Solicitação de exames', patientId, episodeId,
        content: [title || 'Solicitação de exames', ...selectedExams.map((e) => `- ${e}`), justification && `Justificativa: ${justification}`].filter(Boolean).join('\n'),
        meta: {}, telemedicine,
      }
    } else {
      body = {
        kind, title: title || label, patientId, episodeId,
        content: content || (days ? `Afastamento por ${days} dia(s).` : ''),
        meta: kind === 'prescricao' ? { prescriptionType } : days ? { days } : {},
        prescriptionType: kind === 'prescricao' ? prescriptionType : undefined,
        telemedicine,
      }
    }
    const doc = await pepStore.createDocument(patientId, body)
    onCreated(doc)
  }

  return (
    <Card className="p-5 space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-semibold flex items-center gap-2"><FileText className="w-5 h-5 text-salvia-600" /> Nova {label.toLowerCase()}</h2>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>

      <Field label="Título">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${label}`} />
      </Field>

      {kind === 'prescricao' && (
        <>
          <Field label="Tipo de receita">
            <Select value={prescriptionType} onChange={(e) => setPrescriptionType(e.target.value as typeof prescriptionType)}>
              <option value="comum">Comum</option>
              <option value="controlada">Controlada</option>
              <option value="antimicrobiana">Antimicrobiana</option>
            </Select>
          </Field>
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">Modelos frequentes</span>
            <div className="flex flex-wrap gap-2">
              {(isGeral ? PRESCRIPTION_TEMPLATES_GERAL : PRESCRIPTION_TEMPLATES).map((t) => (
                <button key={t.name} type="button" className="px-3 py-1.5 rounded-lg bg-subtle text-[13px] hover:bg-salvia-100" onClick={() => applyPrescriptionTemplate(t)}>
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          <Field label="Posologia e orientações" hint="Legível por leigo — ex.: '1 comprimido via oral, 1x ao dia, pela manhã'.">
            <TextArea className="min-h-[160px]" value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
          <p className="text-[12.5px] text-ink-500">Este documento não direciona o paciente a farmácia específica.</p>
        </>
      )}

      {kind === 'solicitacao_exame' && (
        <>
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">{isGeral ? 'Catálogo Geral' : 'Catálogo GO'} (selecione um ou mais)</span>
            <div className="flex flex-wrap gap-2">
              {(isGeral ? EXAM_CATALOG_GERAL : EXAM_CATALOG).map((e) => (
                <button
                  key={e}
                  type="button"
                  className={`px-3 py-1.5 rounded-lg border text-[13px] ${selectedExams.includes(e) ? 'bg-salvia-100 text-salvia-700 border-salvia-600/30' : 'bg-white text-ink-700 border-line'}`}
                  onClick={() => toggleExam(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <Field label="Justificativa clínica (opcional)">
            <TextArea value={justification} onChange={(e) => setJustification(e.target.value)} />
          </Field>
        </>
      )}

      {kind !== 'solicitacao_exame' && kind !== 'prescricao' && (
        <>
          <div>
            <span className="block text-[12.5px] font-medium text-ink-700 mb-1">{isGeral ? 'Modelos Geral' : 'Modelos GO'}</span>
            <div className="flex flex-wrap gap-2">
              {(isGeral ? CERTIFICATE_TEMPLATES_GERAL : CERTIFICATE_TEMPLATES).filter((t) => t.kind === kind).map((t) => (
                <button key={t.name} type="button" className="px-3 py-1.5 rounded-lg bg-subtle text-[13px] hover:bg-salvia-100" onClick={() => applyCertificateTemplate(t)}>
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          {kind === 'atestado' && (
            <Field label="Dias de afastamento (opcional)">
              <Input type="number" value={days} onChange={(e) => setDays(e.target.value)} />
            </Field>
          )}
          <Field label="Conteúdo do documento">
            <TextArea className="min-h-[140px]" value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
        </>
      )}

      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" checked={telemedicine} onChange={(e) => setTelemedicine(e.target.checked)} />
        Emitido em modalidade de telemedicina
      </label>

      <div className="flex justify-end gap-3 pt-2 border-t border-line">
        <Button onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" disabled={kind !== 'solicitacao_exame' && !content.trim()} onClick={create}>
          Revisar e assinar
        </Button>
      </div>
    </Card>
  )
}

function SignReviewModal({
  doc, patient, profile, onClose, onSigned,
}: {
  doc: MedicalDocument
  patient: import('../types').Patient
  profile: import('../types').DoctorProfile
  onClose: () => void
  onSigned: () => void
}) {
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const text = buildDocumentText({ doc, patient, profile })

  async function sign() {
    setBusy(true)
    setErr('')
    try {
      await pepStore.signDocument(doc.id)
      onSigned()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erro ao assinar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      title="Revisar e assinar"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!confirmed || busy} onClick={sign}>
            {busy ? 'Assinando…' : 'Assinar com ICP-Brasil'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="text-[13px] text-ink-700 space-y-1">
          <p><strong>Médico:</strong> {profile.name} · {profile.crm}{profile.rqe ? ` · RQE ${profile.rqe}` : ''}</p>
          <p><strong>Paciente:</strong> {patient.legal.name}{patient.legal.cpf ? ` · CPF ${patient.legal.cpf}` : ''}</p>
          <p><strong>Data de emissão:</strong> {formatDateTime(doc.recordedAt)}</p>
        </div>
        <pre className="text-[13px] whitespace-pre-wrap bg-subtle rounded-lg p-3 max-h-56 overflow-auto font-sans">{text}</pre>
        <label className="flex items-start gap-2 text-[14px]">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
          <span>Confirmo a identificação da paciente (documento com foto + CPF conferidos).</span>
        </label>
        {err && <p className="text-[13px] text-danger-600">{err}</p>}
      </div>
    </Modal>
  )
}
