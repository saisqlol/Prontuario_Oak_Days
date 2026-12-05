// Tipos de domínio do Prontuário Oak Days (PEP GO + PEP Geral).

/** Modo clínico do prontuário (spec 05/06). */
export type Mode = 'go' | 'geral'

/** Perfil de acesso — controle por perfil (NGS2 / LGPD mínimo privilégio). */
export type Role = 'medica' | 'secretaria' | 'admin'

/** Identidade do ator que executa uma mutação/acesso (Res. CFM 1.638/2002). */
export interface Actor {
  id: string
  name: string
  crm: string // CRM-UF
  rqe?: string
  role: Role
}

/** Perfil profissional (dados do documento — Res. 2.381/2024, art. 2º §1º). */
export interface DoctorProfile {
  name: string
  crm: string // CRM + UF (ex.: "CRM-SP 123456")
  rqe?: string
  phone?: string
  email?: string
  address: string
  city: string
  uf: string
}

export type Sex = 'feminino' | 'masculino'
export type GoStatus = 'nao_gestante' | 'gestante' | 'puerperio' | 'climaterio'
export type MacType =
  | 'nenhum' | 'aco_combinado' | 'progestageno_oral' | 'injetavel_mensal'
  | 'injetavel_trimestral' | 'implante_subdermico' | 'diu_cobre'
  | 'diu_hormonal_siu_lng' | 'barreira' | 'laqueadura' | 'vasectomia_parceiro'
  | 'natural' | 'outro'

export interface LegalGuardian {
  name: string
  documentType: string
  document: string
  cpf: string
}

export interface PatientLegalData {
  name: string
  birthDate: string // AAAA-MM-DD
  sex: Sex
  motherName: string
  naturality: string // município + UF
  address: string
  number?: string
  complement?: string
  neighborhood: string
  city: string
  uf: string
  cep: string
  cpf: string
  rg?: string
  rgIssuer?: string
  guardian?: LegalGuardian
  phone?: string
  email?: string
  occupation?: string
}

export interface PatientGoData {
  menarcheAge?: number
  lastMenstruation?: string // DUM (AAA-MM-DD)
  menstrualCycle?: 'regular' | 'irregular' | 'amenorreia' | 'pos_menopausa'
  mac: MacType
  macStartDate?: string
  macExpiryDate?: string
  goStatus: GoStatus
  lastDeliveryAbortion?: string
  allergies: string[] // alergias em destaque (cabeçalho de 3 s)
}

export interface PriorObstetric {
  id: string
  year: number
  outcome: 'parto_vaginal' | 'cesarea' | 'aborto' | 'ectopica' | 'mola' | 'obito_fetal'
  gestationalAgeWeeks?: number
  newbornWeightG?: number
  complications?: string
}

// ---------- Dados de Clínica Geral (modo 'geral') — spec 06 §2.1 ----------

export type AllergyCategory = 'medicamento' | 'alimento' | 'latex' | 'contraste' | 'outro'
export type AllergySeverity = 'leve' | 'moderada' | 'grave'

export interface Allergy {
  id: string
  agent: string
  category: AllergyCategory
  reaction: string
  severity: AllergySeverity
  active: boolean
}

export interface Comorbidity {
  id: string
  condition: string
  cid?: string
  onsetYear?: number
  status: 'ativo' | 'resolvido'
}

export interface MedicationInUse {
  id: string
  name: string
  dose: string
  frequency: string
  startDate?: string
  active: boolean
}

export interface FamilyHistory {
  id: string
  condition: string
  relation: string
}

export interface Habit {
  id: string
  kind: 'tabagismo' | 'etilismo' | 'atividade_fisica' | 'alimentacao' | 'sono' | 'substancias' | 'outro'
  detail: string
}

export interface Vaccination {
  id: string
  vaccine: string
  date?: string
  note?: string
}

export interface PatientGeraisData {
  comorbidities: Comorbidity[]
  medications: MedicationInUse[]
  allergies: Allergy[]
  familyHistory: FamilyHistory[]
  habits: Habit[]
  vaccinations: Vaccination[]
}

export interface Patient {
  id: string
  mode: Mode // 'go' | 'geral' (default retroativo 'go')
  legal: PatientLegalData
  go: PatientGoData // mantém no Geral com defaults inofensivos (não renderizado)
  geral?: PatientGeraisData
  priorObstetrics: PriorObstetric[]
  createdAt: string
}

export interface GestationalEpisode {
  id: string
  patientId: string
  dum: string // DUM
  correctedDum?: string // DUM corrigida por USG
  correctionNote?: string
  correctionBy?: string
  correctionAt?: string
  reference: 'dum' | 'usg'
  risk: 'habitual' | 'alto_risco'
  riskFactor?: string
  bloodType?: string
  rhNegative?: boolean
  closed: boolean
  closedAt?: string
  delivery?: DeliveryRecord
}

export interface DeliveryRecord {
  date: string
  time?: string
  route: 'vaginal' | 'cesarea' | 'forceps' | 'vacuo'
  gestationalAgeWeeks?: number
  indication?: string
  complications?: string
  newborn: { weightG?: number; apgar1?: number; apgar5?: number; sex?: Sex; malformations?: string }
}

export type EncounterType = 'gineco' | 'pre_natal' | 'puerperio' | 'climaterio' | 'consulta_geral'

export interface VitalSigns {
  systolic?: number
  diastolic?: number
  hr?: number // FC
  rr?: number // FR
  temperature?: number
  weightKg?: number
  heightCm?: number
  auCm?: number // altura uterina
  bcf?: number // batimentos cardíacos fetais
  mf?: 'presente' | 'ausente' | 'diminuida'
  presentation?: 'cefalica' | 'pelvica' | 'transversa' | 'indefinida'
  edema?: 'ausente' | 'membros_inferiores_1' | 'membros_inferiores_2' | 'generalizado'
}

/** Sinais vitais de Clínica Geral (sem campos obstétricos) — spec 06 §2.2. */
export interface GeneralVitalSigns {
  systolic?: number // PA sistólica (mmHg)
  diastolic?: number // PA diastólica (mmHg)
  hr?: number // FC (bpm)
  rr?: number // FR (irpm)
  temperature?: number // °C
  weightKg?: number
  heightCm?: number
  bmi?: number // derivado (peso/altura²)
  spo2?: number // SpO2 (%)
  capillaryGlucose?: number // glicemia capilar (mg/dL)
  pain?: number // escala 0–10
}

export interface EncounterBody {
  mode?: Mode // derivado do paciente (denormalizado para indexação); default 'go'
  type: EncounterType
  episodeId?: string
  chiefComplaint?: string // QP
  hpi?: string // HMA
  reviewOfSystems?: string[] // NOVO — revisão de sistemas (Geral)
  anamnesis?: string // história ginecológica/obstétrica + antecedentes (GO)
  physicalExam?: string // exame específico (espéculo/toque/mamas) ou por sistemas (Geral)
  vitals: VitalSigns // GO
  generalVitals?: GeneralVitalSigns // NOVO — Geral
  diagnoses?: { cid: string; description: string; definitive: boolean }[]
  problemList?: string[] // NOVO — lista de problemas ativos (Geral)
  conduct?: string
  followUp?: string // NOVO — retorno (Geral)
  referral?: string // NOVO — encaminhamento (Geral)
  iaUsed?: boolean // Res. CFM 2.454/2026 — apoio de IA (metadado)
  iaTool?: string
  telemedicine?: boolean // Res. CFM 2.314/2022 (metadado)
}

export interface Encounter {
  id: string
  patientId: string
  episodeId?: string
  body: EncounterBody
  status: 'draft' | 'finalized'
  author: Actor
  recordedAt: string
  finalizedAt?: string
}

export type DocumentKind = 'prescricao' | 'solicitacao_exame' | 'atestado' | 'relatorio' | 'declaracao'

export interface DocumentBody {
  kind: DocumentKind
  title: string
  patientId: string
  episodeId?: string
  /** Conteúdo clínico do documento (texto estruturado/legível). */
  content: string
  /** Campos extras por tipo (ex.: dias de afastamento, CID). */
  meta?: Record<string, string>
  prescriptionType?: 'comum' | 'controlada' | 'antimicrobiana'
  telemedicine?: boolean
}

export interface MedicalDocument {
  id: string
  patientId: string
  body: DocumentBody
  status: 'draft' | 'pending_signature' | 'signed'
  author: Actor
  recordedAt: string
  signedAt?: string
  signInfo?: SignInfo
}

export interface SignInfo {
  provider: string
  /** true = assinatura real ICP-Brasil; false = MOCK (não tem validade jurídica). */
  real: boolean
  signatureB64?: string
  timestamp?: string
  validationUrl?: string
}

export type AttachmentType = 'usg' | 'laboratorio' | 'imagem' | 'documento' | 'outro'

export interface Attachment {
  id: string
  patientId: string
  episodeId?: string
  type: AttachmentType
  examDate?: string // data do exame (distinta da data de anexação)
  fileName: string
  mimeType: string
  sizeBytes: number
  recordedAt: string
  actor: Actor
}

export interface AuditEntry {
  id: string
  occurredAt: string
  actorId: string
  actorCrm: string
  actorName: string
  action: string
  target: string
  metaEnc: string
  iv: string
  prevHash: string
  hash: string
}

/** Registro imutável do event store (append-only + hash chain). */
export interface EventRecord {
  id: string
  aggregateType: 'patient' | 'episode' | 'encounter' | 'document' | 'attachment' | 'profile'
  aggregateId: string
  seq: number
  eventType: string
  occurredAt: string
  deviceId: string
  actorId: string
  actorCrm: string
  actorName: string
  payloadEnc: string
  iv: string
  prevHash: string
  hash: string
}
