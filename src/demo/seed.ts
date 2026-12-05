// Dados de demonstração — popular o prontuário com casos realistas de GO
// para avaliação da v1. USO EXCLUSIVO EM AMBIENTE DE TESTE (dados fictícios).

import type { PepStore } from '../core/store'
import type { DoctorProfile, PatientLegalData, PatientGoData, EncounterBody, DocumentBody } from '../types'

export const DEMO_PASSPHRASE = 'pep-go-demo-2026'

export const DEMO_PROFILE: DoctorProfile = {
  name: 'Dra. Helena Martins',
  crm: 'CRM-SP 123456',
  rqe: 'RQE 45678',
  phone: '(11) 99999-0000',
  email: 'helena.martins@exemplo.com',
  address: 'Rua das Acácias, 120 — Jardim Paulista',
  city: 'São Paulo',
  uf: 'SP',
}

function legal(partial: Partial<PatientLegalData>): PatientLegalData {
  return {
    name: '', birthDate: '', sex: 'feminino', motherName: '', naturality: '',
    address: '', number: '', complement: '', neighborhood: '', city: '', uf: '', cep: '',
    cpf: '', rg: '', rgIssuer: '', phone: '', email: '', occupation: '',
    ...partial,
  }
}

function go(partial: Partial<PatientGoData>): PatientGoData {
  return { goStatus: 'nao_gestante', mac: 'nenhum', allergies: [], ...partial }
}

export async function seedDemoData(store: PepStore): Promise<void> {
  // Paciente 1 — gestante (pré-natal), Rh-, G2P1A0
  const p1 = await store.createPatient(
    legal({
      name: 'Mariana Souza Almeida',
      birthDate: '1998-04-12',
      motherName: 'Lúcia Souza Almeida',
      naturality: 'Campinas - SP',
      address: 'Av. Brasil',
      number: '810',
      neighborhood: 'Centro',
      city: 'São Paulo',
      uf: 'SP',
      cep: '01310-000',
      cpf: '52998224725',
      phone: '(11) 98888-1111',
      occupation: 'Arquiteta',
    }),
    go({ goStatus: 'gestante', mac: 'nenhum', menarcheAge: 12 }),
  )
  await store.addPriorObstetric(p1.id, {
    year: 2022, outcome: 'parto_vaginal', gestationalAgeWeeks: 39, newbornWeightG: 3210, complications: '',
  })
  const ep1 = await store.createEpisode(p1.id, {
    dum: '2026-06-20',
    risk: 'habitual',
    bloodType: 'O',
    rhNegative: true,
  })
  const enc1 = await store.createEncounter(p1.id, {
    type: 'pre_natal',
    episodeId: ep1.id,
    chiefComplaint: 'Retorno de pré-natal — 24ª semana, sem queixas',
    hpi: 'Gestante assintomática, refere movimentação fetal presente.',
    anamnesis: 'G2P1A0. Sorologias do 1º tri sem alterações. Vacinação dTpa pendente.',
    physicalExam: 'Especular: colo sem lesões. Mamas sem nódulos.',
    vitals: { systolic: 118, diastolic: 76, hr: 82, weightKg: 68.4, heightCm: 165, auCm: 24, bcf: 144, mf: 'presente', presentation: 'cefalica', edema: 'ausente' },
    diagnoses: [{ cid: 'Z34', description: 'Supervisão de gravidez normal', definitive: false }],
    conduct: 'Manter suplementação de ferro e ácido fólico. Solicitar TOTG 75g e dTpa. Retorno em 4 semanas.',
  })
  await store.finalizeEncounter(enc1.id)

  const doc1 = await store.createDocument(p1.id, {
    kind: 'prescricao',
    title: 'Sulfato ferroso + ácido fólico',
    patientId: p1.id,
    content: '1) Sulfato ferroso 40 mg — 1 comprimido via oral, 1x ao dia, pela manhã.\n2) Ácido fólico 5 mg — 1 comprimido via oral, 1x ao dia.',
    meta: { prescriptionType: 'comum' },
    prescriptionType: 'comum',
  })
  await store.signDocument(doc1.id)

  // Paciente 2 — não gestante (ginecologia), climatério, alergia
  const p2 = await store.createPatient(
    legal({
      name: 'Ana Beatriz Lima',
      birthDate: '1988-09-03',
      motherName: 'Marta Lima',
      naturality: 'São Paulo - SP',
      address: 'Rua das Flores',
      number: '45',
      neighborhood: 'Moema',
      city: 'São Paulo',
      uf: 'SP',
      cep: '04520-000',
      cpf: '11144477735',
      phone: '(11) 97777-2222',
      occupation: 'Advogada',
    }),
    go({ goStatus: 'climaterio', mac: 'nenhum', menarcheAge: 11, allergies: ['penicilina'], lastMenstruation: '2026-02-10' }),
  )
  await store.addPriorObstetric(p2.id, { year: 2019, outcome: 'cesarea', gestationalAgeWeeks: 38, newbornWeightG: 2980 })
  const enc2 = await store.createEncounter(p2.id, {
    type: 'gineco',
    chiefComplaint: 'Fogachos e irregularidade menstrual há 6 meses',
    hpi: 'Refere fogachos frequentes, insônia e ressecamento vaginal.',
    anamnesis: 'G1P1A0 (cesárea em 2019). Sem comorbidades. Climatério em investigação.',
    physicalExam: 'Exame especular: colo sem lesões, secreção reduzida. Mamas sem nódulos.',
    vitals: { systolic: 122, diastolic: 80, hr: 76, weightKg: 71.0, heightCm: 168 },
    diagnoses: [{ cid: 'N95.1', description: 'Estados associados à menopausa e ao climatério', definitive: false }],
    conduct: 'Solicitar FSH, TSH e perfil lipídico. Avaliar indicação de TRH conforme resultados. Retorno em 30 dias.',
  })
  await store.finalizeEncounter(enc2.id)

  const doc2 = await store.createDocument(p2.id, {
    kind: 'solicitacao_exame',
    title: 'Solicitação de exames',
    patientId: p2.id,
    content: '1) FSH\n2) TSH\n3) Perfil lipídico\n4) Colpocitologia oncótica\n5) Mamografia\n\nJustificativa: climatério — rastreio e investigação hormonal.',
    meta: {},
  })
  await store.signDocument(doc2.id)

  // Paciente 3 — puerpério (revisão de parto)
  const p3 = await store.createPatient(
    legal({
      name: 'Juliana Castro Mendes',
      birthDate: '1995-01-27',
      motherName: 'Rosa Castro Mendes',
      naturality: 'Santos - SP',
      address: 'Rua do Mar',
      number: '300',
      neighborhood: 'Ponta da Praia',
      city: 'Santos',
      uf: 'SP',
      cep: '11030-000',
      cpf: '39053344705',
      phone: '(13) 96666-3333',
      occupation: 'Professora',
    }),
    go({ goStatus: 'puerperio', mac: 'diu_hormonal_siu_lng', macStartDate: '2026-11-20', menarcheAge: 13 }),
  )
  await store.createEncounter(p3.id, {
    type: 'puerperio',
    chiefComplaint: 'Revisão pós-parto (10 dias)',
    hpi: 'Pós-parto vaginal há 10 dias, sem queixas. Amamentação em curso.',
    physicalExam: 'Ferida perineal sem sinais de infecção. Lóquios fisiológicos.',
    vitals: { systolic: 116, diastolic: 74, hr: 78, weightKg: 64.0, heightCm: 162 },
    conduct: 'Orientar contracepção (SIU-LNG já inserido). Rastreio de depressão pós-parto. Retorno em 40 dias.',
  })

  // Paciente 4 — Clínica Geral (comorbidades, medicações, alergia)
  const p4 = await store.createPatient(
    legal({
      name: 'Carlos Eduardo Nunes',
      birthDate: '1975-06-15',
      sex: 'masculino',
      motherName: 'Helena Nunes',
      naturality: 'Belo Horizonte - MG',
      address: 'Rua dos Ipês',
      number: '77',
      neighborhood: 'Savassi',
      city: 'Belo Horizonte',
      uf: 'MG',
      cep: '30112-000',
      cpf: '12345678909',
      phone: '(31) 95555-4444',
      occupation: 'Engenheiro',
    }),
    go({ goStatus: 'nao_gestante', mac: 'nenhum' }),
    'geral',
    {
      comorbidities: [
        { id: 'c1', condition: 'Hipertensão arterial', cid: 'I10', status: 'ativo' },
        { id: 'c2', condition: 'Diabetes mellitus tipo 2', cid: 'E11', status: 'ativo' },
      ],
      medications: [
        { id: 'm1', name: 'Losartana', dose: '50 mg', frequency: '1x/dia', active: true },
        { id: 'm2', name: 'Metformina', dose: '500 mg', frequency: '2x/dia', active: true },
      ],
      allergies: [{ id: 'a1', agent: 'Sulfa', category: 'medicamento', reaction: 'urticária', severity: 'moderada', active: true }],
      familyHistory: [{ id: 'f1', condition: 'Hipertensão arterial', relation: 'pai' }],
      habits: [{ id: 'h1', kind: 'tabagismo', detail: 'cessou há 5 anos' }],
      vaccinations: [{ id: 'v1', vaccine: 'Influenza', date: '2026-04-10' }],
    },
  )
  await store.createEncounter(p4.id, {
    mode: 'geral',
    type: 'consulta_geral',
    chiefComplaint: 'Retorno de hipertensão e diabetes',
    hpi: 'Assintomático. Refere adesão irregular à metformina.',
    vitals: {},
    generalVitals: { systolic: 148, diastolic: 92, hr: 78, weightKg: 88, heightCm: 175, spo2: 97, capillaryGlucose: 142 },
    physicalExam: 'Cardiopulmonar: MV presente sem ruídos adventícios.\nAbdome: livre, sem visceromegalias.',
    diagnoses: [
      { cid: 'I10', description: 'Hipertensão essencial', definitive: true },
      { cid: 'E11', description: 'Diabetes mellitus tipo 2', definitive: true },
    ],
    problemList: ['Hipertensão arterial', 'Diabetes mellitus tipo 2'],
    conduct: 'Reforçar adesão à metformina. Solicitar HbA1c e lipidograma. Retorno em 3 meses.',
    followUp: 'Em 3 meses',
  })
  const enc4 = await store.createEncounter(p4.id, {
    mode: 'geral',
    type: 'consulta_geral',
    chiefComplaint: 'Resultado de exames',
    vitals: {},
    generalVitals: { systolic: 138, diastolic: 86, hr: 74, weightKg: 87, heightCm: 175 },
    conduct: 'Ajustar losartana para 100 mg. Retorno em 3 meses.',
    followUp: 'Em 3 meses',
  })
  await store.finalizeEncounter(enc4.id)
}
