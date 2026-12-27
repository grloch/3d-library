import { createContext, useContext } from 'react';
import { type Idioma, resolverIdioma, TEXTOS, type Textos } from '../../shared/idiomas';
import type { EscolhaDeIdioma } from '../../shared/tipos';

export interface Lingua {
  idioma: Idioma;
  t: Textos;
  tamanho: (bytes: number) => string;
  data: (ms: number) => string;
  medidas: (mm: readonly number[]) => string;
  /** Traduz os estados conhecidos do projeto.json. Os outros aparecem como foram escritos. */
  estado: (texto: string) => string;
}

export function criarLingua(escolha: EscolhaDeIdioma, sistema: readonly string[]): Lingua {
  const { idioma, regiao } = resolverIdioma(escolha, sistema), t = TEXTOS[idioma];
  const numero = (n: number, casas: number): string => n.toLocaleString(regiao, { maximumFractionDigits: casas });
  return {
    idioma, t,
    tamanho: (b) => (b >= 1048576 ? `${numero(b / 1048576, 1)} MB` : `${numero(Math.max(1, Math.round(b / 1024)), 0)} KB`),
    data: (ms) => new Date(ms).toLocaleDateString(regiao),
    medidas: (m) => `${m.map((x) => numero(x, 1)).join(' × ')} mm`,
    estado: (texto) => { const k = texto.toLowerCase(); return Object.hasOwn(t.estados, k) ? t.estados[k as keyof Textos['estados']] : texto; },
  };
}

export const ContextoDaLingua = createContext<Lingua>(criarLingua('auto', []));
export const useLingua = (): Lingua => useContext(ContextoDaLingua);
