// Catálogos / listas de valores padronizados (spec 02 §3.2).

import type { DocumentKind } from '../types'

export const GO_STATUS_LABELS: Record<string, string> = {
  nao_gestante: 'Não gestante',
  gestante: 'Gestante',
  puerperio: 'Puerpério',
  climaterio: 'Climatério',
}

export const MAC_LABELS: Record<string, string> = {
  nenhum: 'Nenhum',
  aco_combinado: 'ACO combinado',
  progestageno_oral: 'Progestágeno oral',
  injetavel_mensal: 'Injetável mensal',
  injetavel_trimestral: 'Injetável trimestral',
  implante_subdermico: 'Implante subdérmico',
  diu_cobre: 'DIU de cobre',
  diu_hormonal_siu_lng: 'SIU-LNG (DIU hormonal)',
  barreira: 'Barreira',
  laqueadura: 'Laqueadura',
  vasectomia_parceiro: 'Vasectomia do parceiro',
  natural: 'Natural',
  outro: 'Outro',
}

export const OUTCOME_LABELS: Record<string, string> = {
  parto_vaginal: 'Parto vaginal',
  cesarea: 'Cesárea',
  aborto: 'Aborto',
  ectopica: 'Ectópica',
  mola: 'Mola',
  obito_fetal: 'Óbito fetal',
}

export const ROUTE_LABELS: Record<string, string> = {
  vaginal: 'Vaginal',
  cesarea: 'Cesárea',
  forceps: 'Fórceps',
  vacuo: 'Vácuo',
}

export const PRESENTATION_LABELS: Record<string, string> = {
  cefalica: 'Cefálica',
  pelvica: 'Pélvica',
  transversa: 'Transversa',
  indefinida: 'Indefinida',
}

export const EDEMA_LABELS: Record<string, string> = {
  ausente: 'Ausente',
  membros_inferiores_1: 'MMII +',
  membros_inferiores_2: 'MMII ++',
  generalizado: 'Generalizado',
}

export const MF_LABELS: Record<string, string> = {
  presente: 'Presente',
  ausente: 'Ausente',
  diminuida: 'Diminuída',
}

export const ENCOUNTER_TYPE_LABELS: Record<string, string> = {
  gineco: 'Ginecologia',
  pre_natal: 'Pré-natal',
  puerperio: 'Puerpério',
  climaterio: 'Climatério',
  consulta_geral: 'Clínica Geral',
}

export const DOCUMENT_KIND_LABELS: Record<string, string> = {
  prescricao: 'Prescrição',
  solicitacao_exame: 'Solicitação de exame',
  atestado: 'Atestado',
  relatorio: 'Relatório',
  declaracao: 'Declaração',
}

export const ATTACHMENT_TYPE_LABELS: Record<string, string> = {
  usg: 'Ultrassom',
  laboratorio: 'Laboratório',
  imagem: 'Imagem',
  documento: 'Documento',
  outro: 'Outro',
}

/** Catálogo de exames frequentes em GO (spec 02, RF-SOL-01). */
export const EXAM_CATALOG: string[] = [
  'Colpocitologia oncótica (Papanicolau)',
  'DNA-HPV',
  'Colposcopia',
  'USG transvaginal',
  'USG de mamas',
  'Mamografia',
  'USG obstétrico (CCN)',
  'USG morfológico 1º tri',
  'USG morfológico 2º tri',
  'USG com Doppler',
  'TOTG 75g',
  'Sorologias de pré-natal',
  'Coombs indireto',
  'Urocultura',
  'Secreção vaginal',
  'Densitometria óssea',
  'Perfil hormonal',
]

/** Modelos de prescrição frequente em GO (spec 02, RF-PRE-01). */
export const PRESCRIPTION_TEMPLATES: { name: string; content: string }[] = [
  {
    name: 'Sulfato ferroso + ácido fólico (pré-natal)',
    content: '1) Sulfato ferroso 40 mg — 1 comprimido via oral, 1x ao dia, pela manhã.\n2) Ácido fólico 5 mg — 1 comprimido via oral, 1x ao dia.',
  },
  {
    name: 'Antiemético (náuseas)',
    content: '1) Dimenidrinato 50 mg — 1 comprimido via oral, a cada 8 horas, se náuseas.',
  },
  {
    name: 'Analgésico simples',
    content: '1) Dipirona 500 mg — 1 comprimido via oral, a cada 6 horas, se dor ou febre.',
  },
  {
    name: 'Progesterona (suporte lúteo)',
    content: '1) Progesterona 200 mg — 1 cápsula via vaginal, 1x ao dia, à noite.',
  },
]

/** Modelos de atestado GO (spec 02, RF-ATE-01). */
export const CERTIFICATE_TEMPLATES: { name: string; kind: DocumentKind }[] = [
  { name: 'Atestado de acompanhamento', kind: 'atestado' },
  { name: 'Atestado de afastamento', kind: 'atestado' },
  { name: 'Atestado de saúde para atividade física', kind: 'atestado' },
  { name: 'Licença-maternidade', kind: 'atestado' },
  { name: 'Declaração de comparecimento', kind: 'declaracao' },
  { name: 'Atestado de gestante para viagem aérea', kind: 'atestado' },
  { name: 'Relatório de pré-natal', kind: 'relatorio' },
  { name: 'Relatório para repouso', kind: 'relatorio' },
]
