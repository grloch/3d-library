import { chaveDeTexto, limparTags } from './tags';

export const CORES = ['cinza', 'vermelho', 'amarelo', 'verde', 'azul', 'roxo'] as const;
export type Cor = (typeof CORES)[number];
/** Aviso que o usuário cria para pôr nas versões, como "Não funcional". */
export interface Marca { nome: string; cor: Cor }

/** Lê marcas de qualquer origem: sem repetir nomes e com cores conhecidas. Nulo se não for uma lista. */
export function limparMarcas(x: unknown): Marca[] | null {
  if (!Array.isArray(x)) return null;
  const vistas = new Set<string>();
  return x.flatMap((m: Partial<Marca> | null) => {
    const [nome] = limparTags([typeof m?.nome === 'string' ? m.nome : '']);
    if (!nome || vistas.has(chaveDeTexto(nome))) return [];
    vistas.add(chaveDeTexto(nome));
    return [{ nome, cor: CORES.find((c) => c === m?.cor) ?? 'cinza' }];
  });
}
