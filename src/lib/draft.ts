// Controle simples de "rascunho não salvo" para o switch de modo (spec 07 §1.3).
// A consulta marca sujo ao editar e limpo ao auto-salvar; o switch consulta antes de trocar.

let dirty = false

export function markDraftDirty(): void {
  dirty = true
}
export function markDraftClean(): void {
  dirty = false
}
export function isDraftDirty(): boolean {
  return dirty
}
