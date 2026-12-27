import { chaveDeTexto } from './tags';

/** O modelo com as peças no lugar. Serve de capa e para o guia de montagem, não para imprimir. */
export const ehMontado = (nome: string): boolean => /(?:^|[\\/])[^\\/]*(?:montad|assembled)[^\\/]*$/i.test(nome);
/** Pasta com as imagens do guia e o modelo montado. Não aparece na lista de arquivos. */
export const ehDaMontagem = (nome: string): boolean => /(?:^|[\\/])(?:montagem|assembly|montaje)[\\/]/i.test(nome);
/** v1, v02-novo, rev 3... */
export const VERSAO = /^(v|ver|vers[aã]o|version|versi[oó]n|rev)[\s._-]*\d+(?=$|[\s._-])/i;

const EXTENSAO = /\.(stl|3mf|zip)$/i;
const RESERVADO = /^(con|prn|aux|nul|com\d|lpt\d)$/;
const TAMANHO_MAXIMO = 60;

/** Um nome legível a partir do nome do arquivo: "Ram_Skull+PS5(2).3mf" vira "Ram Skull PS5". */
export function sugerirNome(arquivo: string): string {
  const limpo = arquivo.replace(EXTENSAO, '')
    .replace(/\(\d+\)/g, ' ')
    .replace(/(?<=[a-zà-ÿ])(?=[A-ZÀ-Þ][a-zà-ÿ])/g, ' ')
    .replace(/[_+~]+|-+/g, ' ')
    .replace(/(?:^|\s)(?:v|ver|rev)\s*\d+(?:\.\d+)*(?=\s|$)/gi, ' ')
    .replace(/(?:^|\s)(?:final|copy|c[oó]pia)(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, TAMANHO_MAXIMO).trim();
  return limpo ? limpo[0].toUpperCase() + limpo.slice(1) : arquivo.replace(EXTENSAO, '').trim() || arquivo;
}

/** Nome de pasta sem acento e sem espaço, que funciona em qualquer sistema. */
export function paraPasta(nome: string): string {
  const limpo = chaveDeTexto(nome).replace(/[^a-z0-9]+/g, '-').slice(0, TAMANHO_MAXIMO).replace(/^-+|-+$/g, '') || 'projeto';
  return RESERVADO.test(limpo) ? `${limpo}-1` : limpo;
}

/** O nome que alguns sites põem no endereço: /models/3129209-ram-skull. */
export function nomeDoLink(link: string): string {
  try {
    const parte = decodeURIComponent(new URL(link).pathname.split('/').filter(Boolean).at(-1) ?? '').replace(/^(?:thing:)?\d+-?/, '');
    return /[a-z]{2}/i.test(parte) ? sugerirNome(parte) : '';
  } catch { return ''; }
}
export const ehLink = (x: unknown): x is string => typeof x === 'string' && /^https?:\/\/[^\s/]+/i.test(x);
