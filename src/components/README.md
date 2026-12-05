# src/components — Componentes de UI compartilhados

- `ui.tsx` — botões, card, chip, campos, modal, seção (com autoria/carimbo), badges de assinatura/sync, toast.
- `ModeSwitch.tsx` — `ModeSwitch` (toggle segmentado acessível) e `ModeBadge` (rótulo do modo ativo, `aria-live`).
- `PatientHeader.tsx` — cabeçalho "visão de 3 segundos" por modo: `GestationalCard` (GO) e `GeraisHeaderSummary` (Geral).
- `GeraisAntecedentsBlock.tsx` — bloco de antecedentes/contexto do cadastro Geral (comorbidades, medicações,
  alergias, familiares, hábitos, vacinas) — componente controlado.

Tokens de cor no `tailwind.config.js` (sálvia no GO, `clinic` no Geral).
