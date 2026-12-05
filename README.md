# Prontuário Oak Days

Prontuário Eletrônico do Paciente (PEP/S-RES) **local-first** para consultório médico, com **dois modos**
no mesmo app, mesmo médico (CRM), mesmo cofre/criptografia, mesma trilha de auditoria e hash chain:

- **PEP GO** — Ginecologia & Obstetrícia (gestação, pré-natal, DUM/DPP/IG, fórmula G_P_A_, cartão da gestante).
- **PEP Geral** — Clínica Geral / Atenção Primária (consulta SOAP, comorbidades, alergias, medicações, CID-10).

> Aplicação pessoal para **uma** médica, uso individual, PWA em desktop + tablet/celular, custo R$ 0.

---

## O que é

Um prontuário eletrônico **offline por padrão**: toda digitação tem *auto-save* local imediato, os dados são
criptografados no dispositivo (E2E) antes de qualquer saída, e as evoluções finalizadas são **imutáveis**
(append-only) — correção só por **adendo/errata**. A ferramenta atende aos requisitos do CFM e da LGPD para
prontuário, documentos médicos e guarda de 20 anos.

### Requisitos regulatórios atendidos

| Requisito | Como é atendido |
|---|---|
| Conteúdo mínimo do prontuário (Res. CFM 1.638/2002) | Anamnese, exame físico, hipóteses (CID), conduta, evolução com **data/hora e profissional** |
| Guarda de 20 anos (Lei 13.787/2018) | Registros imutáveis e permanentes; backup/export cifrado; nenhum `DELETE` físico |
| Documentos médicos (Res. CFM 2.299/2021 e 2.381/2024) | Prescrição/atestado/relatório com os **7 itens mínimos** (nome/CRM-UF/RQE, paciente+CPF, data/hora, contato e endereço) + assinatura digital |
| Assinatura ICP-Brasil | Fluxo "Revisar e assinar" + integração com provedor (Vidaas/BirdID) — MOCK na v1 |
| NGS2 (Res. CFM 1.821/2007) | Autenticação, controle de acesso por perfil, trilha de auditoria, hash chain, backup testável |
| LGPD (Lei 13.709/2018) | Criptografia E2E (zero-knowledge), minimização de dados, cópia ao titular, trilha de acesso |
| Telemedicina (Res. CFM 2.314/2022) e IA (Res. CFM 2.454/2026) | Metadados `telemedicine` e `iaUsed/iaTool` no modelo de eventos |

---

## Como rodar

Pré-requisito: Node.js ≥ 20 (recomendado 20–22 LTS).

```bash
npm install
npm run dev        # http://localhost:5173
```

Outros comandos:

```bash
npm run build      # typecheck (tsc) + build de produção (dist/)
npm run preview    # serve o build de produção
npm test           # vitest — calculadoras + integridade + modo
npm run typecheck  # apenas tsc --noEmit
```

**Primeiro uso:** crie uma **frase-senha mestra** (mín. 10 caracteres) e o **perfil profissional**
(nome, CRM-UF, RQE, endereço). A frase-senha deriva a chave-mestra (Argon2id + AES-256-GCM) e **nunca sai
do dispositivo** — sem ela, os dados ficam ilegíveis.

**Modo demonstração:** na tela inicial, clique em **"Entrar com dados de demonstração"** (senha
`pep-go-demo-2026`) para carregar 4 pacientes fictícias (3 GO + 1 Geral) com evolução, prescrição e
solicitação de exame. Dados fictícios, sem valor clínico.

Para "instalar como app" (PWA), publique o `dist/` em HTTPS (ex.: Cloudflare Pages); manifest e service
worker já estão prontos.

## Executável desktop (Electron)

O mesmo app pode ser embrulhado como aplicativo desktop (Windows x64 e Linux). A interface é a mesma; os
dados (IndexedDB) ficam no perfil do usuário do sistema, sem mudança no núcleo.

```bash
npm run dist:linux   # gera AppImage + .deb (Ubuntu/Debian) em release/
npm run dist:win     # gera instalador NSIS (.exe) em release/ (cross-build via wine)
npm run dist         # gera o instalador da plataforma atual
```

Para rodar o Electron em desenvolvimento (com hot-reload do Vite):

```bash
npm run dev                                              # terminal 1 — Vite em :5173
ELECTRON_START_URL=http://localhost:5173 npm run electron # terminal 2 — janela Electron
```

Notas:
- O instalador Windows é **não assinado** (sem certificado de assinatura de código) — o Windows/SmartScreen
  pode exibir um aviso. Para assinar, configure `CSC_LINK`/`CSC_KEY_PASSWORD` no electron-builder.
- As fontes (Plus Jakarta Sans + Inter) são empacotadas localmente — o executável funciona 100% offline.

---

## Arquitetura (resumo)

```
src/
  core/          # criptografia E2E, event store append-only (hash chain), auditoria, projeções, backup, sync, store
  clinical/      # calculadoras puras + catálogos GO e Geral
  documents/     # fábrica de documentos (dados mínimos), assinatura ICP-Brasil (mock/integração), PDF
  lib/           # StorageAdapter (IndexedDB), utilitários, controle de rascunho
  components/    # UI compartilhada + ModeSwitch/ModeBadge + cabeçalho por modo
  pages/         # Onboarding, Unlock, Dashboard, PatientForm, PatientDetail, Consultation, Documents, Settings
  demo/          # dados de demonstração
  hooks/         # useStore (React)
```

**Princípios centrais:**
- **Append-only:** toda mutação é um *evento* com `seq`, `prevHash`/`hash` encadeados (SHA-256), `occurred_at`
  e ator. Nunca `UPDATE`/`DELETE` destrutivo em registro finalizado — só eventos novos e adendos.
- **Zero-knowledge:** chave-mestra (KEK) derivada com Argon2id; cada registro/anexo cifrado com AES-256-GCM.
  O que sai do dispositivo (backup/cloud) é apenas ciphertext.
- **Dois modos, um domínio:** `Mode = 'go' | 'geral'` (ativo em `kv`); `Patient.mode` segrega listas/formulários.
  Pacientes legados sem `mode` são interpretados como `'go'` (retroativo, sem reescrever eventos).
- **Projeções reconstruíveis:** o estado "atual" deriva do event log por replay; nunca é fonte de verdade.

---

## Como contribuir

1. `npm install` e rode `npm test` para a baseline verde.
2. Crie uma branch (`feat/…`, `fix/…`) e faça commits convencionais (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`).
3. `npm run build` deve passar sem erros e `npm test` com todos os testes verdes.
4. Abra o PR apontando para `main`.

Não-negociáveis de implementação: nunca `UPDATE`/`DELETE` destrutivo em registro clínico finalizado; todo
registro/documento com data/hora e autor; dados sensíveis nunca em claro fora do dispositivo (E2E); trilha de
auditoria de mutações e acessos; backup testável.

---

## Licença

Código proprietário da médica titular do consultório (uso individual). Não redistribuir sem autorização.
*Defina a licença formal antes de qualquer distribuição pública.*
