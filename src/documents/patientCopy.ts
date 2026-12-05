// Cópia do prontuário em PDF (LGPD art. 18; Res. CFM 1.821/2007) — spec 04 §3.7.

import { jsPDF } from 'jspdf'
import type {
  Attachment, DoctorProfile, Encounter, GestationalEpisode, MedicalDocument, Patient,
} from '../types'
import type { Addendum } from '../core/projectors'
import {
  ageFromBirthDate, formatCpf, formatDate, formatDateTime,
} from '../lib/utils'
import {
  ATTACHMENT_TYPE_LABELS, DOCUMENT_KIND_LABELS, ENCOUNTER_TYPE_LABELS, GO_STATUS_LABELS, MAC_LABELS,
} from '../clinical/catalogs'
import { computeGpa } from '../clinical/calculators'
import { buildDocumentText } from './documentFactory'

export interface PatientCopyInput {
  patient: Patient
  profile: DoctorProfile
  episodes: GestationalEpisode[]
  encounters: Encounter[]
  addendums: Addendum[]
  documents: MedicalDocument[]
  attachments: Attachment[]
}

function wrapText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text || ' ', maxWidth)
  for (const line of lines) {
    if (y > 280) {
      doc.addPage()
      y = 20
    }
    doc.text(line, x, y)
    y += lineHeight
  }
  return y
}

function line(doc: jsPDF, y: number, text: string, opts?: { bold?: boolean; size?: number; x?: number }): number {
  const x = opts?.x ?? 20
  const size = opts?.size ?? 10
  doc.setFont('helvetica', opts?.bold ? 'bold' : 'normal')
  doc.setFontSize(size)
  return wrapText(doc, text, x, y, 170, size * 0.55)
}

function sectionTitle(doc: jsPDF, y: number, title: string): number {
  if (y > 260) {
    doc.addPage()
    y = 20
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(94, 125, 106) // salvia-600
  doc.text(title.toUpperCase(), 20, y)
  doc.setTextColor(32, 27, 22) // ink-900
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  return y + 7
}

function vitalsSummary(enc: Encounter): string {
  const v = enc.body.vitals
  const gv = enc.body.generalVitals
  const parts: string[] = []
  if (gv) {
    if (gv.systolic) parts.push(`PA ${gv.systolic}/${gv.diastolic ?? '–'}`)
    if (gv.hr) parts.push(`FC ${gv.hr}`)
    if (gv.weightKg) parts.push(`Peso ${gv.weightKg} kg`)
    if (gv.spo2) parts.push(`SpO2 ${gv.spo2}%`)
    if (gv.capillaryGlucose) parts.push(`Glicemia ${gv.capillaryGlucose} mg/dL`)
    if (gv.pain !== undefined) parts.push(`Dor ${gv.pain}/10`)
  }
  if (parts.length === 0) {
    if (v.systolic) parts.push(`PA ${v.systolic}/${v.diastolic ?? '–'}`)
    if (v.hr) parts.push(`FC ${v.hr}`)
    if (v.weightKg) parts.push(`Peso ${v.weightKg} kg`)
    if (v.auCm) parts.push(`AU ${v.auCm} cm`)
    if (v.bcf) parts.push(`BCF ${v.bcf}`)
  }
  return parts.join(' · ')
}

export function generatePatientCopyPdf(input: PatientCopyInput): Uint8Array {
  const { patient, profile } = input
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setTextColor(32, 27, 22)

  let y = 20

  // a) Cabeçalho da médica
  y = line(doc, y, profile.name, { bold: true, size: 12 })
  y = line(doc, y, profile.crm + (profile.rqe ? ` · RQE ${profile.rqe}` : ''), { size: 10 })
  if (profile.address) y = line(doc, y, `${profile.address} — ${profile.city}/${profile.uf}`, { size: 10 })
  if (profile.phone) y = line(doc, y, `Tel: ${profile.phone}`, { size: 10 })
  if (profile.email) y = line(doc, y, `E-mail: ${profile.email}`, { size: 10 })
  y += 4

  // b) Título + identificação
  y = line(doc, y, 'CÓPIA DO PRONTUÁRIO MÉDICO', { bold: true, size: 13 })
  y += 3
  y = line(doc, y, `Paciente: ${patient.legal.name}`, { bold: true })
  if (patient.legal.cpf) y = line(doc, y, `CPF: ${formatCpf(patient.legal.cpf)}`)
  if (patient.legal.birthDate) {
    y = line(doc, y, `Nascimento: ${formatDate(patient.legal.birthDate)} (${ageFromBirthDate(patient.legal.birthDate)} anos)`)
  }
  y = line(doc, y, `Sexo: ${patient.legal.sex === 'feminino' ? 'Feminino' : 'Masculino'}`)
  if (patient.legal.motherName) y = line(doc, y, `Nome da mãe: ${patient.legal.motherName}`)
  if (patient.legal.naturality) y = line(doc, y, `Naturalidade: ${patient.legal.naturality}`)
  if (patient.legal.address) {
    const addr = [
      patient.legal.address,
      patient.legal.number,
      patient.legal.complement,
      patient.legal.neighborhood,
      `${patient.legal.city}/${patient.legal.uf}`,
      patient.legal.cep,
    ].filter(Boolean).join(', ')
    y = line(doc, y, `Endereço: ${addr}`)
  }
  if (patient.legal.phone) y = line(doc, y, `Contato: ${patient.legal.phone}`)
  if (patient.legal.email) y = line(doc, y, `E-mail: ${patient.legal.email}`)
  if (patient.legal.occupation) y = line(doc, y, `Profissão: ${patient.legal.occupation}`)
  y = line(doc, y, `Data de emissão: ${formatDateTime(new Date().toISOString())}`)
  y += 5

  // c) Resumo clínico por modo
  y = sectionTitle(doc, y, 'Resumo clínico')
  if (patient.mode === 'geral') {
    const geral = patient.geral
    const comorbidities = geral?.comorbidities?.filter((c) => c.status === 'ativo') ?? []
    y = line(doc, y, `Comorbidades: ${comorbidities.map((c) => c.condition).join(', ') || 'nenhuma registrada'}`)
    const meds = geral?.medications?.filter((m) => m.active) ?? []
    y = line(doc, y, `Medicamentos em uso: ${meds.map((m) => `${m.name} ${m.dose}`).join(', ') || 'nenhum'}`)
    const allergies = geral?.allergies?.filter((a) => a.active) ?? []
    y = line(doc, y, `Alergias: ${allergies.map((a) => `${a.agent} (${a.category}, ${a.severity})`).join(', ') || 'nenhuma'}`)
    const fam = geral?.familyHistory ?? []
    if (fam.length) y = line(doc, y, `Antecedentes familiares: ${fam.map((f) => `${f.condition} (${f.relation})`).join(', ')}`)
    const habits = geral?.habits ?? []
    if (habits.length) y = line(doc, y, `Hábitos: ${habits.map((h) => h.detail).join('; ')}`)
    const vaccines = geral?.vaccinations ?? []
    if (vaccines.length) y = line(doc, y, `Vacinas: ${vaccines.map((v) => v.vaccine).join(', ')}`)
  } else {
    y = line(doc, y, `Status gestacional: ${GO_STATUS_LABELS[patient.go.goStatus] ?? patient.go.goStatus}`)
    if (patient.go.menarcheAge) y = line(doc, y, `Menarca: ${patient.go.menarcheAge} anos`)
    if (patient.go.lastMenstruation) y = line(doc, y, `DUM: ${formatDate(patient.go.lastMenstruation)}`)
    y = line(doc, y, `MAC: ${MAC_LABELS[patient.go.mac] ?? patient.go.mac}`)
    const goAllergies = patient.go.allergies?.filter(Boolean) ?? []
    y = line(doc, y, `Alergias: ${goAllergies.join(', ') || 'nenhuma registrada'}`)
    const gpa = computeGpa(patient.priorObstetrics, patient.go.goStatus === 'gestante')
    y = line(doc, y, `Fórmula obstétrica: ${gpa.label}`)
    if (patient.priorObstetrics.length) {
      y = line(doc, y, `Antecedentes obstétricos: ${patient.priorObstetrics.map((o) => `${o.year} — ${o.outcome}`).join('; ')}`)
    }
    for (const ep of input.episodes) {
      const parts = [`DUM ${formatDate(ep.dum)}`]
      if (ep.correctedDum) parts.push(`corrigida ${formatDate(ep.correctedDum)}`)
      parts.push(`risco ${ep.risk}`)
      if (ep.rhNegative) parts.push('Rh-')
      if (ep.closed) parts.push('encerrada')
      y = line(doc, y, `Episódio gestacional: ${parts.join(' · ')}`)
    }
  }
  y += 5

  // d) Linha do tempo clínica (mais antigo → mais recente)
  y = sectionTitle(doc, y, 'Linha do tempo clínica')

  type Item =
    | { kind: 'encounter'; at: string; data: Encounter }
    | { kind: 'document'; at: string; data: MedicalDocument }
    | { kind: 'attachment'; at: string; data: Attachment }
    | { kind: 'addendum'; at: string; data: Addendum }

  const items: Item[] = [
    ...input.encounters.map((e) => ({ kind: 'encounter' as const, at: e.recordedAt, data: e })),
    ...input.documents.map((d) => ({ kind: 'document' as const, at: d.recordedAt, data: d })),
    ...input.attachments.map((a) => ({ kind: 'attachment' as const, at: a.recordedAt, data: a })),
    ...input.addendums.map((a) => ({ kind: 'addendum' as const, at: a.recordedAt, data: a })),
  ].sort((a, b) => a.at.localeCompare(b.at))

  if (items.length === 0) {
    y = line(doc, y, 'Sem registros clínicos.')
  }

  for (const item of items) {
    if (item.kind === 'encounter') {
      const e = item.data
      y = line(doc, y, `Consulta — ${ENCOUNTER_TYPE_LABELS[e.body.type] ?? e.body.type}`, { bold: true })
      y = line(doc, y, `${formatDateTime(e.recordedAt)} · ${e.author.name} ${e.author.crm}`)
      if (e.body.chiefComplaint) y = line(doc, y, `QP: ${e.body.chiefComplaint}`)
      if (e.body.hpi) y = line(doc, y, `HDA: ${e.body.hpi}`)
      if (e.body.anamnesis) y = line(doc, y, `Anamnese: ${e.body.anamnesis}`)
      if (e.body.physicalExam) y = line(doc, y, `Exame físico: ${e.body.physicalExam}`)
      const vs = vitalsSummary(e)
      if (vs) y = line(doc, y, `Sinais vitais: ${vs}`)
      if (e.body.diagnoses?.length) {
        y = line(doc, y, `Hipóteses: ${e.body.diagnoses.map((d) => `${d.cid || ''} ${d.description}`.trim()).join('; ')}`)
      }
      if (e.body.problemList?.length) y = line(doc, y, `Problemas ativos: ${e.body.problemList.join(', ')}`)
      if (e.body.conduct) y = line(doc, y, `Conduta: ${e.body.conduct}`)
      if (e.body.followUp) y = line(doc, y, `Retorno: ${e.body.followUp}`)
      if (e.body.referral) y = line(doc, y, `Encaminhamento: ${e.body.referral}`)
      y += 3
    } else if (item.kind === 'document') {
      const d = item.data
      y = line(doc, y, `${DOCUMENT_KIND_LABELS[d.body.kind] ?? d.body.kind}: ${d.body.title}`, { bold: true })
      y = line(doc, y, `${formatDateTime(d.recordedAt)} · ${d.author.name} ${d.author.crm}`)
      const text = buildDocumentText({ doc: d, patient, profile })
      y = line(doc, y, text)
      y += 3
    } else if (item.kind === 'attachment') {
      const a = item.data
      y = line(doc, y, `Anexo — ${ATTACHMENT_TYPE_LABELS[a.type] ?? a.type}: ${a.fileName}`, { bold: true })
      y = line(doc, y, `${formatDateTime(a.recordedAt)}${a.examDate ? ` · exame em ${formatDate(a.examDate)}` : ''}`)
      y += 3
    } else {
      const a = item.data
      y = line(doc, y, 'Adendo/errata', { bold: true })
      y = line(doc, y, `${formatDateTime(a.recordedAt)} · ${a.author.name} ${a.author.crm}`)
      y = line(doc, y, a.note)
      y += 3
    }
  }

  // e) Rodapé
  y += 6
  y = line(doc, y, '_________________________________________', { x: 20 })
  y = line(doc, y, `${profile.name} · ${profile.crm}${profile.rqe ? ` · RQE ${profile.rqe}` : ''}`, { bold: true })
  y = line(doc, y, 'Cópia fornecida ao titular (LGPD art. 18; Res. CFM 1.821/2007)', { size: 9 })
  y = line(doc, y, `Emitida em ${formatDateTime(new Date().toISOString())}`, { size: 9 })

  return new Uint8Array(doc.output('arraybuffer'))
}
