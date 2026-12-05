// Primeira execução: criar chave-mestra (frase-senha) + perfil da médica.

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { pepStore } from '../core/store'
import type { DoctorProfile } from '../types'
import { Button, Card, Field, Input, AlertBanner } from '../components/ui'
import { DEMO_PASSPHRASE, DEMO_PROFILE, seedDemoData } from '../demo/seed'

export default function Onboarding() {
  const nav = useNavigate()
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [profile, setProfile] = useState<DoctorProfile>({
    name: '', crm: '', rqe: '', phone: '', email: '', address: '', city: '', uf: '',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const set = (k: keyof DoctorProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setProfile((p) => ({ ...p, [k]: e.target.value }))

  const canSubmit =
    pass.length >= 10 && pass === pass2 && profile.name.trim() && profile.crm.trim() && profile.address.trim()

  async function submit() {
    setBusy(true)
    setErr('')
    try {
      await pepStore.createMaster(pass, { ...profile, name: profile.name.trim(), crm: profile.crm.trim() })
      await pepStore.setIsDemo(false)
      nav('/')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erro ao criar chave-mestra')
    } finally {
      setBusy(false)
    }
  }

  async function runDemo() {
    setBusy(true)
    setErr('')
    try {
      await pepStore.createMaster(DEMO_PASSPHRASE, DEMO_PROFILE)
      await seedDemoData(pepStore)
      await pepStore.setIsDemo(true)
      nav('/')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erro ao carregar demonstração')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg p-6">
        <div className="flex items-center gap-3 mb-1">
          <ShieldCheck className="w-8 h-8 text-salvia-600" />
          <div>
            <h1 className="text-[22px] font-bold">Bem-vinda ao Prontuário Oak Days</h1>
            <p className="text-[13.5px] text-ink-500">Prontuário local-first · criptografia no cliente (zero-knowledge)</p>
          </div>
        </div>

        <AlertBanner tone="info">
          Crie uma <strong>frase-senha forte</strong> (mín. 10 caracteres). Ela deriva a chave-mestra (Argon2id + AES-256-GCM) e
          <strong> nunca sai deste dispositivo</strong>. Sem ela, os dados ficam ilegíveis — anote-a e guarde em local seguro.
        </AlertBanner>

        <div className="mt-5 space-y-4">
          <Field label="Frase-senha mestra" required>
            <Input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirmar frase-senha" required error={pass2 && pass !== pass2 ? 'As frases não coincidem' : undefined}>
            <Input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" />
          </Field>

          <div className="border-t border-line pt-4">
            <h2 className="text-[16px] font-semibold mb-3">Seu perfil profissional (Res. CFM 2.381/2024)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Nome completo" required>
                <Input value={profile.name} onChange={set('name')} placeholder="Dra. Fulana de Tal" />
              </Field>
              <Field label="CRM-UF" required hint="Ex.: CRM-SP 123456">
                <Input value={profile.crm} onChange={set('crm')} placeholder="CRM-SP 123456" />
              </Field>
              <Field label="RQE (se houver)">
                <Input value={profile.rqe} onChange={set('rqe')} placeholder="RQE 12345" />
              </Field>
              <Field label="Telefone">
                <Input value={profile.phone} onChange={set('phone')} placeholder="(11) 99999-9999" />
              </Field>
              <div className="md:col-span-2">
                <Field label="Endereço profissional" required>
                  <Input value={profile.address} onChange={set('address')} placeholder="Rua, número, bairro" />
                </Field>
              </div>
              <Field label="Cidade">
                <Input value={profile.city} onChange={set('city')} />
              </Field>
              <Field label="UF">
                <Input value={profile.uf} onChange={set('uf')} maxLength={2} />
              </Field>
            </div>
          </div>

          {err && <AlertBanner tone="danger">{err}</AlertBanner>}

          <Button variant="primary" className="w-full" disabled={!canSubmit || busy} onClick={submit}>
            {busy ? 'Derivando chave (pode levar alguns segundos)…' : 'Criar cofre e entrar'}
          </Button>

          <div className="flex items-center gap-3 text-[13px] text-ink-500 my-2">
            <span className="flex-1 h-px bg-line" /> ou <span className="flex-1 h-px bg-line" />
          </div>

          <Button variant="secondary" className="w-full" disabled={busy} onClick={runDemo}>
            Entrar com dados de demonstração (4 pacientes fictícias)
          </Button>
          <p className="text-[12px] text-ink-500 text-center">
            Modo de teste: senha <span className="font-mono">pep-go-demo-2026</span> · dados fictícios, sem valor clínico.
          </p>
        </div>
      </Card>
    </div>
  )
}
