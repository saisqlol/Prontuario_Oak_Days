// Assinatura digital ICP-Brasil — spec 01 §3.3/§5, spec 03 §4.
// PONTO DE INTEGRAÇÃO: a v1 implementa um MOCK documentado (não tem validade
// jurídica) e deixa pronta a integração com provedor de assinatura em nuvem
// (Vidaas/BirdID) ou WebPKI local. A assinatura real depende de conta/certificado
// da médica — ver README ("O que falta para produção").

import type { Actor, SignInfo } from '../types'
import { sha256Hex } from '../core/crypto'
import { toB64 } from '../core/crypto'
import { nowIso } from '../lib/utils'

export interface SignProvider {
  name: string
  /** Retorna SignInfo. `real: true` somente quando assinado por ICP-Brasil de verdade. */
  sign(pdfBytes: Uint8Array, actor: Actor): Promise<SignInfo>
}

/** MOCK — gera hash + carimbo de tempo local, SEM validade jurídica. */
export class MockSignProvider implements SignProvider {
  name = 'mock-icp-brasil'
  async sign(pdfBytes: Uint8Array, actor: Actor): Promise<SignInfo> {
    const digest = sha256Hex([toB64(pdfBytes), actor.id, actor.crm, actor.name])
    return {
      provider: this.name,
      real: false,
      signatureB64: toB64(new TextEncoder().encode(digest)),
      timestamp: nowIso(),
      validationUrl: undefined,
    }
  }
}

/**
 * Integração real (provedor de assinatura remota, ex.: Vidaas/BirdID).
 * O fluxo esperado: envia o PDF (hash do documento + dados do assinante) ao
 * provedor, que devolve o PDF PAdES assinado + carimbo de tempo da TSA.
 * Implemente o transporte conforme a API do provedor escolhido.
 */
export interface RemoteSignConfig {
  endpoint: string // URL da API do provedor (assinar)
  token?: string // token de acesso (nunca persistir em texto claro — usar o cofre)
  providerName: string
}

export class RemoteCloudSignProvider implements SignProvider {
  name: string
  private endpoint: string
  private token?: string

  constructor(config: RemoteSignConfig) {
    this.name = config.providerName
    this.endpoint = config.endpoint
    this.token = config.token
  }

  async sign(pdfBytes: Uint8Array, actor: Actor): Promise<SignInfo> {
    if (!this.endpoint) {
      throw new Error('Provedor de assinatura não configurado — configure o endpoint no painel de Configurações.')
    }
    // Exemplo de contrato (ajustar ao provedor):
    // POST {endpoint} com { pdf: base64, actor: {name, crm, rqe}, hash }
    // Resposta esperada: { signedPdf: base64 (PAdES), timestamp, validationUrl }
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({
        pdf: toB64(pdfBytes),
        actor: { name: actor.name, crm: actor.crm },
      }),
    })
    if (!res.ok) {
      throw new Error(`Provedor de assinatura indisponível (HTTP ${res.status}). Salve como pendente e assine depois.`)
    }
    const body = (await res.json()) as { signedPdf?: string; timestamp?: string; validationUrl?: string; signature?: string }
    return {
      provider: this.name,
      real: true,
      signatureB64: body.signature ?? body.signedPdf,
      timestamp: body.timestamp,
      validationUrl: body.validationUrl ?? 'https://validar.iti.gov.br',
    }
  }
}

/** Fábrica: mock por padrão; remote quando configurado. */
export function createSignProvider(remote?: RemoteSignConfig | null): SignProvider {
  if (remote?.endpoint) return new RemoteCloudSignProvider(remote)
  return new MockSignProvider()
}
