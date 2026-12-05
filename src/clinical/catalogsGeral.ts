// Catálogos do modo Clínica Geral (PEP Geral) — spec 05 §4.
// Separado de catalogs.ts (GO) para não misturar contextos clínicos.

import type { DocumentKind } from '../types'

/** CID-10 frequentes em Clínica Geral (lista não exaustiva, editável). */
export const CID_GERAL: { cid: string; description: string }[] = [
  { cid: 'I10', description: 'Hipertensão essencial (primária)' },
  { cid: 'E11', description: 'Diabetes mellitus tipo 2' },
  { cid: 'E78', description: 'Dislipidemia' },
  { cid: 'E66', description: 'Obesidade' },
  { cid: 'J02', description: 'Faringite aguda' },
  { cid: 'J06', description: 'Infecção aguda das vias aéreas superiores (IVAS)' },
  { cid: 'J45', description: 'Asma' },
  { cid: 'J44', description: 'Doença pulmonar obstrutiva crônica (DPOC)' },
  { cid: 'N39.0', description: 'Infecção do trato urinário de localização não especificada' },
  { cid: 'K21', description: 'Doença do refluxo gastroesofágico (DRGE)' },
  { cid: 'K29', description: 'Gastrite e duodenite' },
  { cid: 'M54', description: 'Dorsalgia' },
  { cid: 'G43', description: 'Enxaqueca' },
  { cid: 'F32', description: 'Episódio depressivo' },
  { cid: 'F41', description: 'Outros transtornos ansiosos' },
  { cid: 'E03', description: 'Hipotireoidismo' },
  { cid: 'D50', description: 'Anemia por deficiência de ferro' },
  { cid: 'J18', description: 'Pneumonia' },
  { cid: 'R51', description: 'Cefaleia' },
  { cid: 'R10', description: 'Dor abdominal e pélvica' },
]

/** Exames frequentes em Clínica Geral (RF-GER-20). */
export const EXAM_CATALOG_GERAL: string[] = [
  'Hemograma completo',
  'Glicemia de jejum',
  'Hemoglobina glicada (HbA1c)',
  'Lipidograma',
  'TSH + T4 livre',
  'Ureia + Creatinina',
  'Sódio/Potássio',
  'TGO/TGP',
  'EAS + urocultura',
  'ECG de repouso',
  'Raio-X de tórax',
  'Espirometria',
  'Teste ergométrico',
  'USG de abdome total',
  'Endoscopia digestiva alta',
  'Colonoscopia',
  'VHS/PCR',
]

/** Modelos de prescrição frequente em Clínica Geral (RF-GER-18). */
export const PRESCRIPTION_TEMPLATES_GERAL: { name: string; content: string }[] = [
  {
    name: 'HAS (1ª linha)',
    content: '1) Losartana 50 mg — 1 comprimido via oral, 1x ao dia, pela manhã.',
  },
  {
    name: 'DM2',
    content: '1) Metformina 500 mg — 1 comprimido via oral, 2x ao dia, após o café da manhã e o jantar.',
  },
  {
    name: 'Dislipidemia',
    content: '1) Sinvastatina 20 mg — 1 comprimido via oral, 1x ao dia, à noite.',
  },
  {
    name: 'Analgésico/antitérmico',
    content: '1) Dipirona 500 mg — 1 comprimido via oral, a cada 6 horas, se dor ou febre.',
  },
  {
    name: 'IVAS sintomático',
    content: '1) Paracetamol 500 mg — 1 comprimido via oral, a cada 6 horas, se dor ou febre.',
  },
]

/** Modelos de atestado/declaração em Clínica Geral (RF-GER-22). */
export const CERTIFICATE_TEMPLATES_GERAL: { name: string; kind: DocumentKind }[] = [
  { name: 'Atestado de afastamento', kind: 'atestado' },
  { name: 'Atestado de comparecimento', kind: 'atestado' },
  { name: 'Atestado de saúde para atividade física', kind: 'atestado' },
  { name: 'Declaração de aptidão', kind: 'declaracao' },
  { name: 'Relatório para empresa/seguradora', kind: 'relatorio' },
]

/** Comorbidades frequentes (chips do cadastro Geral) — RF-GER-02. */
export const COMORBIDITY_SUGGESTIONS: string[] = [
  'Hipertensão arterial',
  'Diabetes mellitus',
  'Dislipidemia',
  'Cardiopatia',
  'Asma',
  'DPOC',
  'Hipotireoidismo',
  'Doença renal crônica',
  'Transtorno psiquiátrico',
  'Neoplasia',
  'Cirurgia prévia',
]

/** Revisão de sistemas (checklist opcional do SOAP) — RF-GER-09. */
export const REVIEW_OF_SYSTEMS: string[] = [
  'Geral',
  'Cardiovascular',
  'Respiratório',
  'Gastrointestinal',
  'Geniturinário',
  'Neurológico',
  'Musculoesquelético',
  'Psíquico',
]

/** Seções do exame físico por aparelhos — RF-GER-15. */
export const PHYSICAL_EXAM_SECTIONS_GERAL: string[] = [
  'Cabeça e pescoço',
  'Cardiopulmonar',
  'Abdome',
  'Membros',
  'Neurológico',
  'Pele',
  'Psíquico',
]
