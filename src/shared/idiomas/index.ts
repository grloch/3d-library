import { en } from './en';
import { es } from './es';
import { pt, type Textos } from './pt';

export type { Textos };
export const TEXTOS = { pt, en, es } satisfies Record<string, Textos>;
export type Idioma = keyof typeof TEXTOS;
export const NOMES: Readonly<Record<Idioma, string>> = { pt: 'Português', en: 'English', es: 'Español' };
/** Usado quando o computador está em um idioma que o programa não tem. */
const RESERVA: Idioma = 'en';

export const ehIdioma = (x: unknown): x is Idioma => typeof x === 'string' && Object.hasOwn(TEXTOS, x);

/** Idioma dos textos e a região usada em números e datas (pt-BR, es-MX...). */
export function resolverIdioma(escolha: Idioma | 'auto', sistema: readonly string[]): { idioma: Idioma; regiao: string } {
  const base = (r: string): string => r.toLowerCase().split(/[-_]/)[0];
  const idioma = escolha === 'auto' ? (sistema.map(base).find(ehIdioma) ?? RESERVA) : escolha;
  return { idioma, regiao: sistema.find((r) => base(r) === idioma) ?? idioma };
}
