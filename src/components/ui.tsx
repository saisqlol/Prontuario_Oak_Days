// Componentes de UI compartilhados — sistema de design (spec 04 §1).

import { useEffect, useRef, useState } from 'react'
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react'
import { Cloud, CloudOff, Check, Clock, FileCheck2, Loader2, Lock } from 'lucide-react'
import { formatDateTime } from '../lib/utils'

type SignStatus = 'signed' | 'pending' | 'not_required'

// ---------- Button ----------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-salvia-600 text-white hover:bg-salvia-700 disabled:bg-ink-500/40',
  secondary: 'bg-white text-ink-900 border border-line hover:bg-subtle',
  ghost: 'bg-transparent text-ink-700 hover:bg-subtle',
  danger: 'bg-danger-600 text-white hover:opacity-90',
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`min-h-[44px] px-4 rounded-lg font-semibold text-[15px] transition-colors disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  )
}

// ---------- Card ----------
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-surface rounded-card shadow-soft border border-line ${className}`}>{children}</div>
}

// ---------- Chip ----------
export function Chip({
  selected,
  onClick,
  children,
  tone = 'salvia',
}: {
  selected?: boolean
  onClick?: () => void
  children: ReactNode
  tone?: 'salvia' | 'lavanda' | 'terracotta'
}) {
  const tones = {
    salvia: 'bg-salvia-100 text-salvia-700 border-salvia-600/30',
    lavanda: 'bg-lavanda-100 text-lavanda-500 border-lavanda-500/30',
    terracotta: 'bg-terracotta-100 text-terracotta-500 border-terracotta-500/30',
  }
  const base = onClick ? 'cursor-pointer hover:opacity-90' : 'cursor-default'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg border text-[13.5px] font-medium min-h-[36px] transition-colors ${base} ${
        selected ? tones[tone] : 'bg-white text-ink-700 border-line'
      }`}
    >
      {children}
    </button>
  )
}

// ---------- Field ----------
export function Field({
  label,
  required,
  error,
  children,
  hint,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="block text-[12.5px] font-medium text-ink-700 mb-1">
        {label} {required && <span className="text-danger-600">*</span>}
      </span>
      {children}
      {hint && !error && <span className="block text-[12px] text-ink-500 mt-1">{hint}</span>}
      {error && <span className="block text-[12px] text-danger-600 mt-1">{error}</span>}
    </label>
  )
}

const inputCls =
  'w-full min-h-[44px] px-3 rounded-lg border border-line bg-white text-[15px] text-ink-900 placeholder:text-ink-500 focus:border-salvia-600 focus:outline-none'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputCls} ${className}`} {...props} />
}

export function TextArea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputCls} py-2 min-h-[88px] ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputCls} ${className}`} {...props}>
      {children}
    </select>
  )
}

// ---------- Modal ----------
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-900/30" onClick={onClose} />
      <div className="relative bg-surface rounded-modal shadow-soft w-full max-w-lg max-h-[90vh] overflow-auto">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 className="text-[20px] font-semibold">{title}</h2>
        </div>
        <div className="px-6 py-4">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-line flex gap-3 justify-end">{footer}</div>}
      </div>
    </div>
  )
}

// ---------- EmptyState ----------
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="text-center py-16 px-6">
      <p className="text-[16px] font-semibold text-ink-900">{title}</p>
      <p className="text-[14px] text-ink-500 mt-2 max-w-sm mx-auto">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  )
}

// ---------- AlertBanner ----------
export function AlertBanner({
  tone,
  children,
}: {
  tone: 'danger' | 'warning' | 'info'
  children: ReactNode
}) {
  const tones = {
    danger: 'bg-danger-100 text-danger-600 border-danger-600/30',
    warning: 'bg-terracotta-100 text-warning-600 border-terracotta-500/30',
    info: 'bg-lavanda-100 text-info-600 border-lavanda-500/30',
  }
  return <div className={`rounded-lg border px-4 py-3 text-[14px] font-medium ${tones[tone]}`}>{children}</div>
}

// ---------- Section (bloco clínico com autoria) ----------
export function Section({
  title,
  authorName,
  authorCrm,
  recordedAt,
  sealed,
  children,
  action,
}: {
  title: string
  authorName?: string
  authorCrm?: string
  recordedAt?: string
  sealed?: boolean
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-3 border-b border-line flex items-center justify-between">
        <h3 className="text-[16px] font-semibold flex items-center gap-2">
          {sealed && <Lock className="w-4 h-4 text-success-600" aria-label="imutável" />}
          {title}
        </h3>
        {action}
      </div>
      <div className="px-5 py-4">{children}</div>
      {(authorName || recordedAt) && (
        <div className="px-5 py-2 bg-subtle text-[12.5px] text-ink-500">
          {sealed ? 'Registro lacrado (imutável) — ' : 'Registrado em '}
          {recordedAt && formatDateTime(recordedAt)}
          {authorName && ` por ${authorName} ${authorCrm ?? ''}`}
        </div>
      )}
    </Card>
  )
}

// ---------- SignStatusBadge ----------
export function SignStatusBadge({
  status,
  timestamp,
  real,
}: {
  status: SignStatus
  timestamp?: string
  real?: boolean
}) {
  if (status === 'signed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-success-600">
        <FileCheck2 className="w-4 h-4" />
        {real ? 'Assinado ICP-Brasil' : 'Assinado (MOCK — sem validade jurídica)'}
        {timestamp && ` · ${formatDateTime(timestamp)}`}
      </span>
    )
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-warning-600">
        <Clock className="w-4 h-4" />
        Pendente de assinatura
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-500">
      <Check className="w-4 h-4" />
      Sem assinatura necessária
    </span>
  )
}

// ---------- SyncStatusBadge ----------
export function SyncStatusBadge({ savedLocal, synced, note }: { savedLocal: boolean; synced: boolean; note?: string }) {
  return (
    <div
      className="inline-flex items-center gap-2 text-[12.5px] font-medium text-ink-700 bg-subtle rounded-full px-3 py-1.5 min-h-[36px]"
      title={note}
    >
      {savedLocal && <Check className="w-4 h-4 text-success-600" />}
      {synced ? <Cloud className="w-4 h-4 text-success-600" /> : <CloudOff className="w-4 h-4 text-warning-600" />}
      <span>Salvo neste computador{synced ? ' • Sincronizado na nuvem' : ' • Offline'}</span>
      {!synced && note && <span className="hidden md:inline text-ink-500">— {note}</span>}
    </div>
  )
}

// ---------- Spinner ----------
export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[14px] text-ink-700">
      <Loader2 className="w-4 h-4 animate-spin" />
      {label ?? 'Processando…'}
    </span>
  )
}

// ---------- Toast simples ----------
export function useToast(): [ReactNode, (msg: string, tone?: 'ok' | 'err') => void] {
  const [state, setState] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const show = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setState({ msg, tone })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState(null), 3500)
  }
  const node = state ? (
    <div
      className={`fixed bottom-4 right-4 z-[60] rounded-lg px-4 py-3 text-[14px] font-medium shadow-soft ${
        state.tone === 'ok' ? 'bg-salvia-700 text-white' : 'bg-danger-600 text-white'
      }`}
    >
      {state.msg}
    </div>
  ) : null
  return [node, show]
}
