// Fábrica de documentos médicos — dados mínimos obrigatórios
// (Res. CFM 2.381/2024, art. 2º §1º; Res. 2.299/2021) — spec 01 §3.4.

import type { DoctorProfile, MedicalDocument, Patient } from '../types'
import { formatDateTime } from '../lib/utils'
import { DOCUMENT_KIND_LABELS } from '../clinical/catalogs'

export interface DocumentRenderInput {
  doc: MedicalDocument
  patient: Patient
  profile: DoctorProfile
}

function headerLines(input: DocumentRenderInput): string[] {
  const { profile, patient, doc } = input
  const lines: string[] = []
  lines.push(profile.name)
  lines.push(profile.crm + (profile.rqe ? ` · RQE ${profile.rqe}` : ''))
  if (profile.address) lines.push(`${profile.address} — ${profile.city}/${profile.uf}`)
  if (profile.phone) lines.push(`Tel: ${profile.phone}`)
  if (profile.email) lines.push(`E-mail: ${profile.email}`)
  lines.push('')
  lines.push(`${DOCUMENT_KIND_LABELS[doc.body.kind] ?? doc.body.kind}: ${doc.body.title}`)
  lines.push('')
  lines.push(`Paciente: ${patient.legal.name}`)
  if (patient.legal.cpf) lines.push(`CPF: ${patient.legal.cpf}`)
  lines.push('')
  return lines
}

function footerLines(input: DocumentRenderInput): string[] {
  const { doc, profile } = input
  const lines: string[] = []
  lines.push('')
  lines.push(`Data de emissão: ${formatDateTime(doc.recordedAt)}`)
  if (doc.body.telemedicine) lines.push('Emitido em modalidade de telemedicina (Res. CFM 2.314/2022).')
  if (doc.body.kind === 'prescricao') {
    lines.push('Este documento não direciona o paciente a farmácia específica.')
  }
  lines.push('')
  lines.push('_________________________________________')
  lines.push(`${profile.name} · ${profile.crm}${profile.rqe ? ` · RQE ${profile.rqe}` : ''}`)
  if (doc.status === 'signed' && doc.signInfo) {
    lines.push(doc.signInfo.real ? 'Assinado digitalmente (ICP-Brasil)' : 'ASSINATURA DE DEMONSTRAÇÃO (MOCK — sem validade jurídica)')
    if (doc.signInfo.timestamp) lines.push(`Carimbo de tempo: ${formatDateTime(doc.signInfo.timestamp)}`)
  } else {
    lines.push('Pendente de assinatura digital (ICP-Brasil)')
  }
  return lines
}

/** Texto plano do documento (legível, reprodutível). */
export function buildDocumentText(input: DocumentRenderInput): string {
  const parts = [...headerLines(input), input.doc.body.content, ...footerLines(input)]
  return parts.join('\n')
}

/** HTML do documento (prévia fiel + impressão). */
export function buildDocumentHtml(input: DocumentRenderInput): string {
  const { doc, patient, profile } = input
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')
  const content = esc(doc.body.content)
  const tele = doc.body.telemedicine
    ? '<p class="tag">Emitido em modalidade de telemedicina (Res. CFM 2.314/2022)</p>'
    : ''
  const noPharmacy =
    doc.body.kind === 'prescricao'
      ? '<p class="note">Este documento não direciona o paciente a farmácia específica.</p>'
      : ''
  const signBlock =
    doc.status === 'signed' && doc.signInfo
      ? `<div class="sign">
           <p>_________________________________________</p>
           <p><strong>${esc(profile.name)} · ${esc(profile.crm)}${profile.rqe ? ' · RQE ' + esc(profile.rqe) : ''}</strong></p>
           <p class="stamp">${doc.signInfo.real ? 'Assinado digitalmente (ICP-Brasil)' : 'ASSINATURA DE DEMONSTRAÇÃO (MOCK — sem validade jurídica)'}</p>
           ${doc.signInfo.timestamp ? `<p class="stamp">Carimbo de tempo: ${formatDateTime(doc.signInfo.timestamp)}</p>` : ''}
         </div>`
      : `<div class="sign"><p>_________________________________________</p><p class="stamp">Pendente de assinatura digital (ICP-Brasil)</p></div>`

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/>
  <style>
    body { font-family: 'Plus Jakarta Sans', Inter, sans-serif; color: #201B16; max-width: 720px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .muted { color: #4B443C; font-size: 14px; }
    .meta { color: #4B443C; font-size: 14px; margin: 2px 0; }
    .rule { border-top: 1px solid #E6DED4; margin: 20px 0; }
    .content { white-space: pre-wrap; font-size: 15px; margin: 16px 0; }
    .note { color: #4B443C; font-size: 13px; }
    .tag { color: #8D7DA8; font-size: 13px; }
    .sign { margin-top: 40px; font-size: 14px; }
    .stamp { color: #3E7A4F; font-size: 12.5px; }
  </style></head><body>
  <h1>${esc(profile.name)}</h1>
  <p class="muted">${esc(profile.crm)}${profile.rqe ? ' · RQE ' + esc(profile.rqe) : ''}</p>
  <p class="meta">${esc(profile.address)} — ${esc(profile.city)}/${esc(profile.uf)}</p>
  ${profile.phone ? `<p class="meta">Tel: ${esc(profile.phone)}</p>` : ''}
  ${profile.email ? `<p class="meta">E-mail: ${esc(profile.email)}</p>` : ''}
  <div class="rule"></div>
  <h1>${esc(DOCUMENT_KIND_LABELS[doc.body.kind] ?? doc.body.kind)}: ${esc(doc.body.title)}</h1>
  <p class="meta"><strong>Paciente:</strong> ${esc(patient.legal.name)}</p>
  ${patient.legal.cpf ? `<p class="meta"><strong>CPF:</strong> ${esc(patient.legal.cpf)}</p>` : ''}
  <div class="content">${content}</div>
  ${noPharmacy}${tele}
  <p class="muted">Data de emissão: ${formatDateTime(doc.recordedAt)}</p>
  ${signBlock}
  </body></html>`
}
