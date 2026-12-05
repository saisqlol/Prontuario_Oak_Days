// Shell do aplicativo: gate de cofre + navegação + busca global + status de sync.

import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Search, Users, Settings2, Lock, HeartPulse, Stethoscope } from 'lucide-react'
import { pepStore } from './core/store'
import type { Mode } from './types'
import { useStore } from './hooks/useStore'
import { SyncStatusBadge, Modal, Button, AlertBanner } from './components/ui'
import { ModeBadge, ModeSwitch } from './components/ModeSwitch'
import { markDraftClean } from './lib/draft'
import Onboarding from './pages/Onboarding'
import Unlock from './pages/Unlock'
import Dashboard from './pages/Dashboard'
import PatientDetail from './pages/PatientDetail'
import PatientForm from './pages/PatientForm'
import Consultation from './pages/Consultation'
import Documents from './pages/Documents'
import Settings from './pages/Settings'

function GlobalSearch() {
  const snap = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLInputElement | null>(null)
  const results = q.trim() ? pepStore.searchPatients(q, snap.mode).slice(0, 6) : []

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ref.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-ink-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          ref={ref}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Buscar paciente (Cmd/Ctrl+K)"
          className="w-64 md:w-80 min-h-[40px] pl-9 pr-3 rounded-lg border border-line bg-white text-[14px] focus:border-salvia-600 focus:outline-none"
        />
      </div>
      {open && results.length > 0 && (
        <ul className="absolute z-40 mt-1 w-full bg-surface rounded-card shadow-soft border border-line overflow-hidden">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full text-left px-3 py-2 hover:bg-subtle text-[14px]"
                onMouseDown={() => nav(`/pacientes/${p.id}`)}
              >
                <span className="font-medium">{p.legal.name}</span>
                <span className="text-ink-500"> · {p.legal.cpf}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function NavLink({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors ${
        active ? 'bg-salvia-100 text-salvia-700' : 'text-ink-700 hover:bg-subtle'
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  )
}

function Shell() {
  const snap = useStore()
  const location = useLocation()
  const nav = useNavigate()
  const [pendingMode, setPendingMode] = useState<Mode | null>(null)
  const [exitDemo, setExitDemo] = useState(false)

  function handleModeChange(next: Mode) {
    if (next === snap.mode) return
    setPendingMode(next)
  }

  async function confirmModeChange() {
    if (!pendingMode) return
    await pepStore.setMode(pendingMode)
    markDraftClean()
    setPendingMode(null)
    nav('/')
  }

  const modeName = (m: Mode) => (m === 'geral' ? 'Clínica Geral' : 'Ginecologia & Obstetrícia (GO)')

  const isGeral = snap.mode === 'geral'
  const subtitle = isGeral ? 'Clínica Geral' : 'Ginecologia & Obstetrícia'
  return (
    <div className="min-h-screen flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-4 sticky top-0 h-screen">
        <div className="flex items-center gap-2 px-3 mb-6">
          {isGeral ? (
            <Stethoscope className="w-7 h-7 text-clinic-600" />
          ) : (
            <HeartPulse className="w-7 h-7 text-salvia-600" />
          )}
          <div>
            <p className="font-bold leading-tight">Prontuário Oak Days</p>
            <p className="text-[11.5px] text-ink-500">{subtitle}</p>
          </div>
        </div>
        <div className="px-1 mb-4">
          <ModeSwitch value={snap.mode} onChange={handleModeChange} />
        </div>
        <nav className="space-y-1">
          <NavLink to="/" icon={<Users className="w-4 h-4" />} label="Pacientes" active={location.pathname === '/'} />
          <NavLink to="/configuracoes" icon={<Settings2 className="w-4 h-4" />} label="Configurações" active={location.pathname === '/configuracoes'} />
        </nav>
        <div className="mt-auto pt-4">
          <button
            type="button"
            onClick={() => pepStore.lock()}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] text-ink-700 hover:bg-subtle"
          >
            <Lock className="w-4 h-4" /> Bloquear
          </button>
          {snap.profile && (
            <p className="px-3 mt-2 text-[12px] text-ink-500 truncate">{snap.profile.name} · {snap.profile.crm}</p>
          )}
        </div>
      </aside>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur border-b border-line px-4 md:px-6 py-3 flex items-center gap-3">
          <div className="md:hidden flex items-center gap-2 mr-1">
            {isGeral ? (
              <Stethoscope className="w-6 h-6 text-clinic-600" />
            ) : (
              <HeartPulse className="w-6 h-6 text-salvia-600" />
            )}
            <span className="font-bold">Oak Days</span>
          </div>
          <ModeBadge mode={snap.mode} />
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2">
            <SyncStatusBadge savedLocal={snap.syncStatus.savedLocal} synced={snap.syncStatus.synced} note={snap.syncStatus.note} />
          </div>
        </header>

        {/* Nav mobile: switch de modo + navegação */}
        <nav className="md:hidden flex flex-wrap items-center gap-1 px-3 py-2 border-b border-line bg-surface">
          <ModeSwitch value={snap.mode} onChange={handleModeChange} />
          <span className="ml-auto flex gap-1">
            <NavLink to="/" icon={<Users className="w-4 h-4" />} label="Pacientes" active={location.pathname === '/'} />
            <NavLink to="/configuracoes" icon={<Settings2 className="w-4 h-4" />} label="Config" active={location.pathname === '/configuracoes'} />
          </span>
        </nav>

        {snap.isDemo && (
          <div className="px-4 md:px-6 pt-3">
            <AlertBanner tone="warning">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <span><strong>Modo de teste</strong> — dados fictícios, sem valor clínico.</span>
                <Button variant="secondary" onClick={() => setExitDemo(true)}>Sair do modo de teste</Button>
              </div>
            </AlertBanner>
          </div>
        )}

        <main className="flex-1 px-4 md:px-8 py-6 max-w-6xl w-full mx-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/pacientes/nova" element={<PatientForm />} />
            <Route path="/pacientes/:id" element={<PatientDetail />} />
            <Route path="/pacientes/:id/editar" element={<PatientForm />} />
            <Route path="/pacientes/:id/consulta" element={<Consultation />} />
            <Route path="/pacientes/:id/documentos" element={<Documents />} />
            <Route path="/configuracoes" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <Modal
        open={pendingMode !== null}
        title="Trocar de módulo"
        onClose={() => setPendingMode(null)}
        footer={
          <>
            <Button onClick={() => setPendingMode(null)}>Não</Button>
            <Button variant="primary" onClick={confirmModeChange}>Sim</Button>
          </>
        }
      >
        <p className="text-[14px] text-ink-700">
          Você está trocando de módulo de <strong>{modeName(snap.mode)}</strong> para{' '}
          <strong>{pendingMode ? modeName(pendingMode) : ''}</strong>. Se estiver editando algum paciente
          ou fazendo uma consulta e não salvar antes, todo o seu progresso será perdido. Tem certeza que
          deseja fazer essa alteração?
        </p>
      </Modal>

      <Modal
        open={exitDemo}
        title="Sair do modo de teste"
        onClose={() => setExitDemo(false)}
        footer={
          <>
            <Button onClick={() => setExitDemo(false)}>Cancelar</Button>
            <Button variant="danger" onClick={async () => { await pepStore.resetVault(); window.location.reload() }}>Apagar demo e sair</Button>
          </>
        }
      >
        <p className="text-[14px] text-ink-700">
          Ao sair, os dados de demonstração serão <strong>apagados deste dispositivo</strong> e você criará um novo cofre com seu perfil real.
        </p>
      </Modal>
    </div>
  )
}

export default function App() {
  const snap = useStore()
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    pepStore.init().then(() => setInitialized(true))
  }, [])

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-500 text-[14px]">
        Carregando cofre local…
      </div>
    )
  }

  if (!snap.lockerExists) return <Onboarding />
  if (!snap.unlocked) return <Unlock />
  return <Shell />
}
