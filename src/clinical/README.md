# src/clinical — Domínio clínico (calculadoras e catálogos)

- `calculators.ts` — funções **puras e determinísticas**: DPP (Naegele), Idade Gestacional (semanas+dias),
  IG por CCN, fórmula G_P_A_, IMC e critério de correção por USG. Operam sobre datas locais (sem off-by-one por UTC).
- `catalogs.ts` — catálogos do **PEP GO** (status GO, MAC, desfechos, sinais, exames, modelos de prescrição/atestado).
- `catalogsGeral.ts` — catálogos do **PEP Geral** (CID-10, exames, modelos de prescrição/atestado, comorbidades,
  revisão de sistemas, seções do exame físico).

Regra: catálogos são **sugestões editáveis**; nunca decisão diagnóstica/terapêutica automática.
