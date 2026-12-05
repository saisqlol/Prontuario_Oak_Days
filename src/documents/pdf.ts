// Geração de PDF dos documentos (PAdES placeholder) — jsPDF.
// O PDF assinado é armazenado cifrado no prontuário e preservado por 20 anos.

import { jsPDF } from 'jspdf'
import type { DocumentRenderInput } from './documentFactory'
import { buildDocumentText } from './documentFactory'

function wrapText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text, maxWidth)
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

export function generateDocumentPdf(input: DocumentRenderInput): Uint8Array {
  const text = buildDocumentText(input)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(32, 27, 22)
  let y = 20
  const lineHeight = 5
  const lines = text.split('\n')
  for (const line of lines) {
    y = wrapText(doc, line || ' ', 20, y, 170, lineHeight)
    if (y > 280) {
      doc.addPage()
      y = 20
    }
    y += line === '' ? 1 : 0
  }
  return new Uint8Array(doc.output('arraybuffer'))
}

export function downloadPdf(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
