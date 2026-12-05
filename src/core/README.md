# src/core — Núcleo (criptografia, event store, auditoria, projeções, backup, sync, store)

Camada de domínio e infraestrutura local. **Não** depende de UI.

| Arquivo | Responsabilidade |
|---|---|
| `crypto.ts` | AES-256-GCM (Web Crypto) + Argon2id (`@noble/hashes`) — KEK zero-knowledge; interface `CryptoLike` |
| `eventStore.ts` | Event log **append-only** com hash chain (SHA-256), `seq` por agregado, `verifyChain()` |
| `audit.ts` | Trilha de auditoria imutável de **mutações e acessos**, com hash chain própria |
| `projectors.ts` | Projeções derivadas por replay (estado "atual"); default retroativo `mode='go'` e merge de `Patient.geral` |
| `backup.ts` | Export/import de backup (somente ciphertext); campo `kv` opcional (retrocompatível) |
| `sync.ts` | Interface `SyncAdapter`; v1 = `LocalOnlySync` (Supabase Free SP é plug-in futuro) |
| `store.ts` | Orquestrador central (`PepStore`): criptografia + eventos + auditoria + projeções + modo ativo em `kv` |
| `core.test.ts` | Vitest — calculadoras, hash chain, E2E round-trip, retrocompatibilidade e segregação por modo, backup |

Regra: nunca `UPDATE`/`DELETE` destrutivo em registro finalizado — só eventos novos e adendos.
