export const TAMANHO_MAXIMO_DA_TAG = 40;

/** Compara sem maiúsculas e sem acentos: "Decoração" e "decoracao" são a mesma tag. */
export const chaveDeTexto = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function limparTags(tags: readonly string[]): string[] {
  const unicas = new Map<string, string>();
  for (const t of tags) {
    const limpa = t.replace(/[#,]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TAMANHO_MAXIMO_DA_TAG).trim();
    if (limpa && !unicas.has(chaveDeTexto(limpa))) unicas.set(chaveDeTexto(limpa), limpa);
  }
  return [...unicas.values()];
}
