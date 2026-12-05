# src/lib — Utilitários e infraestrutura de baixo nível

- `storage.ts` — interface `StorageAdapter` + implementação `IndexedDbAdapter` (default). Isola o motor de
  persistência para plugar SQLite/OPFS + FTS5 sem tocar no domínio.
- `utils.ts` — ids, data/hora local (formatação de `AAAA-MM-DD` sem off-by-one por UTC), validação de CPF, bytes.
- `draft.ts` — flag global de "rascunho não salvo" para o switch de modo (aviso antes de alternar).

Regra: nenhum dado sensível em claro fora do dispositivo; a busca é local (in-memory na v1).
