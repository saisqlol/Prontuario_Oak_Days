# src/documents — Documentos médicos e assinatura

- `documentFactory.ts` — monta o documento com os **dados mínimos** da Res. CFM 2.381/2024 (art. 2º §1º):
  nome/CRM-UF/RQE, paciente+CPF, data/hora, contato e endereço do médico; nota de não direcionamento a farmácia.
- `signature.ts` — **ponto de integração ICP-Brasil**: `MockSignProvider` (demonstração, sem validade jurídica)
  e `RemoteCloudSignProvider` (Vidaas/BirdID via API). Validação gratuita via ITI/CFM.
- `pdf.ts` — geração de PDF (jsPDF) e download.

Regra: assinar nunca é implícito; o PDF assinado (PAdES) é armazenado cifrado para preservação de 20 anos.
