// Desbloqueio do cofre local com a frase-senha mestra.

import { useState } from 'react'
import { Lock } from 'lucide-react'
import { pepStore } from '../core/store'
import { Button, Card, Field, Input, AlertBanner } from '../components/ui'

export default function Unlock() {
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function submit() {
    setBusy(true)
    setErr('')
    const ok = await pepStore.unlock(pass)
    setBusy(false)
    if (!ok) setErr('Frase-senha incorreta. Tente novamente.')
    // sucesso → App re-renderiza e roteia
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-4">
          <Lock className="w-8 h-8 text-salvia-600" />
          <div>
            <h1 className="text-[22px] font-bold">Cofre bloqueado</h1>
            <p className="text-[13.5px] text-ink-500">Digite sua frase-senha para acessar o prontuário</p>
          </div>
        </div>
        <Field label="Frase-senha mestra" required>
          <Input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            autoFocus
            autoComplete="current-password"
          />
        </Field>
        {err && (
          <div className="mt-3">
            <AlertBanner tone="danger">{err}</AlertBanner>
          </div>
        )}
        <Button variant="primary" className="w-full mt-5" disabled={!pass || busy} onClick={submit}>
          {busy ? 'Desbloqueando…' : 'Desbloquear'}
        </Button>
      </Card>
    </div>
  )
}
