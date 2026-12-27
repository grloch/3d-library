import type { Arquivo } from '../../../shared/tipos';
import type { Vetor } from '../modelo/tipos';
import { type Bloco, lerMarkdown } from './markdown';

/** O que o modelo 3D mostra em uma etapa. `de` é o lado de onde a peça vem; nulo se ela já está no lugar. */
export type Cena = { modo: 'tudo' | 'separado' } | { modo: 'corpos'; corpos: { numero: number; de: Vetor | null }[] };
export interface Etapa { titulo: string; blocos: Bloco[]; cena: Cena | null }
export type Parte = { tipo: 'bloco'; bloco: Bloco } | { tipo: 'etapa'; indice: number };
export interface Guia { partes: Parte[]; etapas: Etapa[] }

const ETAPA = /^\d+[.)]\s+(.+)$/;
const GUIA = /(?:^|\/)(?:montagem|montaje|assembly)\.md$/i;
const MONTADO = /montad|assembled/i;

export const guiaDe = (arquivos: readonly Arquivo[]): Arquivo | undefined => arquivos.find((a) => GUIA.test(a.nome));
/** O modelo que o guia mostra: o que tem "montado" no nome. */
export const montadoDe = (arquivos: readonly Arquivo[]): Arquivo | undefined => arquivos.find((a) => a.tipo === 'modelo' && MONTADO.test(a.nome));

/** `3d: tudo`, `3d: separado` ou as peças da etapa: `3d: 1 2 3:+z` mostra 1 e 2 no lugar e a 3 chegando por cima. */
export function lerCena(comentario: string): Cena | null {
  const texto = /^3d\s*:\s*(.+)$/is.exec(comentario)?.[1].trim().toLowerCase();
  if (!texto) return null;
  if (texto === 'tudo' || texto === 'all') return { modo: 'tudo' };
  if (texto === 'separado' || texto === 'apart') return { modo: 'separado' };
  const corpos = texto.split(/[\s,]+/).map((x) => {
    const m = /^(\d+)(?::([+-])([xyz]))?$/.exec(x);
    return m && { numero: Number(m[1]), de: m[3] ? (['x', 'y', 'z'].map((e) => (e === m[3] ? (m[2] === '-' ? -1 : 1) : 0)) as Vetor) : null };
  });
  return corpos.every((c) => c !== null) ? { modo: 'corpos', corpos } : null;
}

/** Cada título de nível 3 com número é uma etapa, até o próximo título do mesmo nível ou acima. */
export function lerGuia(texto: string): Guia {
  const partes: Parte[] = [], etapas: Etapa[] = [];
  let etapa: Etapa | null = null;
  for (const bloco of lerMarkdown(texto)) {
    if (bloco.tipo === 'titulo' && bloco.nivel <= 3) {
      const titulo = bloco.nivel === 3 ? ETAPA.exec(bloco.texto)?.[1] : undefined;
      etapa = titulo ? { titulo, blocos: [], cena: null } : null;
      if (etapa) { partes.push({ tipo: 'etapa', indice: etapas.length }); etapas.push(etapa); continue; }
    }
    if (bloco.tipo === 'comentario') { if (etapa) etapa.cena = lerCena(bloco.texto) ?? etapa.cena; }
    else if (etapa) etapa.blocos.push(bloco);
    else partes.push({ tipo: 'bloco', bloco });
  }
  return { partes, etapas };
}

/** Antes da primeira etapa, as peças ficam separadas. Uma etapa sem cena continua com a da anterior. */
export function cenaDaEtapa(etapas: readonly Etapa[], indice: number): Cena | null {
  if (!etapas.some((e) => e.cena)) return null;
  if (indice < 0) return { modo: 'separado' };
  return etapas.slice(0, indice + 1).findLast((e) => e.cena)?.cena ?? { modo: 'tudo' };
}
