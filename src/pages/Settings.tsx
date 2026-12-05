// Configurações: perfil, assinatura, backup, integridade e trilha de auditoria.

import { useRef, useState } from 'react'
import { ShieldCheck, Lock, Download, Upload, FileSearch } from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { pepStore } from '../core/store'
import type { DoctorProfile } from '../types'
import type { BackupFile } from '../core/backup'
import { downloadJson } from '../core/backup'
import { formatDateTime } from '../lib/utils'
import { Button, Card, Field, Input, Section, AlertBanner, useToast } from '../components/ui'

export default function Settings() {
  const snap = useStore()
  const [toast, showToast] = useToast()
  const profile = snap.profile

  const [form, setForm] = useState<DoctorProfile | null>(profile)
  const [signEndpoint, setSignEndpoint] = useState('')
  const [signToken, setSignToken] = useState('')
  const [chainResult, setChainResult] = useState<{ events: boolean; audit: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const set = (k: keyof DoctorProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f))

  async function saveProfile() {
    if (!form) return
    await pepStore.updateProfile({ ...form, name: form.name.trim(), crm: form.crm.trim() })
    showToast('Perfil atualizado')
  }

  async function doExport() {
    const backup = await pepStore.exportBackupFile()
    downloadJson(backup, `pep-go-backup-${backup.exportedAt.slice(0, 10)}.json`)
    showToast('Backup exportado (apenas cifrado)')
  }

  async function doImport(file: File) {
    try {
      const text = await file.text()
      const backup = JSON.parse(text) as BackupFile
      await pepStore.importBackupFile(backup)
      showToast('Backup restaurado — replay do event log concluído')
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Erro ao importar', 'err')
    }
  }

  async function verify() {
    setChainResult(await pepStore.verifyChains())
  }

  function saveSigning() {
    pepStore.configureSigning(signEndpoint.trim() ? { endpoint: signEndpoint.trim(), token: signToken || undefined, providerName: 'icp-brasil-cloud' } : null)
    showToast(signEndpoint.trim() ? 'Provedor de assinatura configurado' : 'Assinatura em modo MOCK (demonstração)')
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-8">
      <h1 className="text-[22px] font-bold">Configurações</h1>

      <Section title="Perfil profissional (Res. CFM 2.381/2024)">
        {form && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Nome completo" required><Input value={form.name} onChange={set('name')} /></Field>
            <Field label="CRM-UF" required><Input value={form.crm} onChange={set('crm')} /></Field>
            <Field label="RQE"><Input value={form.rqe} onChange={set('rqe')} /></Field>
            <Field label="Telefone"><Input value={form.phone} onChange={set('phone')} /></Field>
            <Field label="E-mail"><Input value={form.email} onChange={set('email')} /></Field>
            <Field label="Endereço profissional" required><Input value={form.address} onChange={set('address')} /></Field>
            <Field label="Cidade"><Input value={form.city} onChange={set('city')} /></Field>
            <Field label="UF"><Input value={form.uf} onChange={set('uf')} maxLength={2} /></Field>
            <div className="md:col-span-2 flex justify-end">
              <Button variant="primary" onClick={saveProfile}>Salvar perfil</Button>
            </div>
          </div>
        )}
      </Section>

      <Section title="Assinatura digital ICP-Brasil">
        <div className="space-y-3">
          <AlertBanner tone="warning">
            <strong>Modo atual: MOCK</strong> — a assinatura de demonstração <strong>não tem validade jurídica</strong>.
            Para produção, configure o endpoint do provedor (Vidaas/BirdID) ou use WebPKI com certificado A1/A3 da médica.
          </AlertBanner>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Endpoint do provedor de assinatura em nuvem">
              <Input value={signEndpoint} onChange={(e) => setSignEndpoint(e.target.value)} placeholder="https://api.provedor.example/assinar" />
            </Field>
            <Field label="Token de acesso (fica só neste dispositivo)" hint="Nunca armazenar em texto claro no cloud">
              <Input type="password" value={signToken} onChange={(e) => setSignToken(e.target.value)} />
            </Field>
          </div>
          <p className="text-[12.5px] text-ink-500">
            Validação gratuita da assinatura: <a className="text-salvia-600 underline" href="https://validar.iti.gov.br" target="_blank" rel="noreferrer">validar.iti.gov.br</a> ou validador do CFM.
          </p>
          <Button variant="secondary" onClick={saveSigning}>Aplicar configuração de assinatura</Button>
        </div>
      </Section>

      <Section title="Backup e restauração (testável)">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={doExport}><Download className="w-4 h-4" /> Exportar backup (JSON cifrado)</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="w-4 h-4" /> Restaurar backup</Button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
        </div>
        <p className="text-[12.5px] text-ink-500 mt-2">
          O backup contém apenas <strong>ciphertext</strong> (E2E): sem a frase-senha, é inútil. A restauração faz <strong>replay do event log</strong> em dispositivo limpo.
        </p>
      </Section>

      <Section title="Integridade (hash chain)">
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={verify}><ShieldCheck className="w-4 h-4" /> Verificar cadeias</Button>
          {chainResult && (
            <span className={`text-[14px] font-semibold ${chainResult.events && chainResult.audit ? 'text-success-600' : 'text-danger-600'}`}>
              {chainResult.events && chainResult.audit ? 'Íntegro (eventos + auditoria)' : 'Falha de integridade detectada'}
            </span>
          )}
        </div>
      </Section>

      <Section title="Trilha de auditoria (acessos e mutações)">
        {snap.auditEntries.length === 0 ? (
          <p className="text-[13.5px] text-ink-500">Nenhum registro de auditoria.</p>
        ) : (
          <ul className="space-y-1 max-h-96 overflow-auto">
            {snap.auditEntries.slice(0, 200).map((a) => (
              <li key={a.id} className="flex items-center gap-3 text-[13px] py-1 border-b border-line">
                <FileSearch className="w-4 h-4 text-ink-500 shrink-0" />
                <span className="font-mono text-[12.5px]">{formatDateTime(a.occurredAt)}</span>
                <span className="font-medium">{a.action}</span>
                <span className="text-ink-500 truncate">{a.target}</span>
                <span className="text-ink-500 shrink-0">{a.actorName} {a.actorCrm}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Card className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[14px] text-ink-700">
          <Lock className="w-4 h-4" /> Bloquear o cofre (fecha a sessão local)
        </div>
        <Button variant="danger" onClick={() => pepStore.lock()}>Bloquear agora</Button>
      </Card>
    </div>
  )
}
