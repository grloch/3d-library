import { chaveDeTexto } from './tags';

export const EFEITOS = ['normal', 'fosco', 'silk', 'metalico', 'pedra', 'madeira', 'transparente', 'galaxia', 'glitter', 'carbono', 'brilhaNoEscuro'] as const;
export type Efeito = (typeof EFEITOS)[number];

/** Uma cor de filamento. O SKU vai no verso da plaquinha e pode ficar vazio. */
export interface CorDoFilamento { nome: string; sku: string; /** Como #rrggbb, só para ver na tela. */ cor: string; /** O acabamento, também só para ver. */ efeito: Efeito; /** O filamento acabou. */ falta?: boolean }
export const INFOS = ['bico', 'mesa', 'secagem', 'velocidade', 'preparo'] as const;
export type InfoDaPaleta = (typeof INFOS)[number];
/** As cores de uma linha de filamento de uma marca. */
export interface Paleta { id: string; marca: string; /** PLA, PETG e outros. Pode ficar vazio. */ material: string; linha: string; cores: CorDoFilamento[]; /** Como imprimir. Só para consultar: não vai para o 3MF. */ infos?: Partial<Record<InfoDaPaleta, string>>; observacoes?: string }
/** O que vai para o 3MF do leque de amostras. */
export interface PedidoDeAmostra { marca: string; material?: string; linha: string; cores: Pick<CorDoFilamento, 'nome' | 'sku'>[]; /** As duas capas do leque, com a marca e a linha. */ capas: boolean }
/** `letras`: a fonte não tem algum destes caracteres. `mesas`: passou do que o fatiador aceita. */
export type ResultadoDaAmostra = { estado: 'mesas' } | { estado: 'letras'; faltam: string } | { estado: 'aberta'; nome: string };

export const LIMITES = { marca: 24, material: 16, linha: 24, cor: 40, sku: 20, cores: 100, info: 120, observacoes: 4000 } as const;
export const COR_PADRAO = '#8e9196';

/** Uma linha só, sem espaços repetidos nem caracteres que um XML não aceita. */
const texto = (x: unknown, maximo: number): string => (typeof x === 'string' ? x : '').replace(/[\s\p{Cc}\p{Cs}\uFFFE\uFFFF]+/gu, ' ').trim().slice(0, maximo).trim();
const objeto = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null ? x as Record<string, unknown> : {});
const ehEfeito = (x: unknown): x is Efeito => EFEITOS.some((e) => e === x);
const ehCor = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);

/** Já vêm no programa. Os outros o usuário põe em Configurações. */
export const FABRICANTES: readonly string[] = ['3D Fila', '3D Prime', 'Anycubic', 'Bambu Lab', 'Cliever', 'colorFabb', 'Creality', 'Elegoo', 'Eryone', 'eSUN', 'Fiberlogy', 'FormFutura', 'Geeetech', 'Generic', 'GTMax3D', 'Hatchbox', 'Inland', 'Jayo', 'Kingroon', 'National 3D', 'Overture', 'Polymaker', 'Proto-pasta', 'Prusament', 'Spectrum', 'SUNLU', 'Voolt3D'];

/** Em ordem, sem repetir, mesmo que mudem as maiúsculas ou os acentos. */
export const juntarNomes = (...listas: readonly (readonly string[])[]): string[] => {
  const unicos = new Map<string, string>();
  for (const nome of listas.flat()) if (nome && !unicos.has(chaveDeTexto(nome))) unicos.set(chaveDeTexto(nome), nome);
  return [...unicos.values()].sort((a, b) => a.localeCompare(b));
};

/** Os que o usuário criou. Os que já vêm no programa saem. */
const limparCriados = (x: unknown, prontos: readonly string[], maximo: number): string[] => {
  const fora = new Set(prontos.map(chaveDeTexto));
  return juntarNomes((Array.isArray(x) ? x : []).map((n) => texto(n, maximo)).filter((n) => !fora.has(chaveDeTexto(n)))).slice(0, 200);
};
export const limparFabricantes = (x: unknown): string[] => limparCriados(x, FABRICANTES, LIMITES.marca);

/** O tipo do plástico. Como nos fabricantes, o usuário pode pôr outros. */
export const MATERIAIS: readonly string[] = ['ABS', 'ASA', 'HIPS', 'PA', 'PC', 'PCTG', 'PET', 'PETG', 'PLA', 'PP', 'PVA', 'TPU'];
export const limparMateriais = (x: unknown): string[] => limparCriados(x, MATERIAIS, LIMITES.material);
const temMaterial = (linha: string, material: string): boolean => {
  const l = chaveDeTexto(linha), m = chaveDeTexto(material);
  // Siglas curtas, como PC e PA, só valem sozinhas. As outras valem também coladas, como em ePLA.
  return m.length > 3 || m === 'pla' ? l.includes(m) : new RegExp(`(?:^|[^a-z])${m.replace(/[^a-z0-9]/g, '\\$&')}(?![a-z])`).test(l);
};
/** Um palpite pelo nome da linha, como "Rapid PETG". */
export const materialPelaLinha = (linha: string): string => (/nylon/i.test(linha) ? 'PA' : MATERIAIS.find((m) => temMaterial(linha, m)) ?? '');
/** A linha com o material na frente, se ela ainda não disser qual é. É o que sai escrito na plaquinha. */
export function linhaCompleta({ material = '', linha }: { material?: string; linha: string }): string {
  if (!material || temMaterial(linha, material)) return linha;
  return /[\p{L}\p{N}]/u.test(linha) ? `${material} ${linha}` : material;
}

/** As cores sem nome saem. */
const limparCores = (x: unknown, linha: string): CorDoFilamento[] => (Array.isArray(x) ? x : []).map(objeto)
  .map((c) => ({ c, nome: texto(c.nome, LIMITES.cor) }))
  .map(({ c, nome }) => ({ nome, sku: texto(c.sku, LIMITES.sku), cor: ehCor(c.cor) ? c.cor.toLowerCase() : COR_PADRAO, efeito: ehEfeito(c.efeito) ? c.efeito : efeitoPeloNome(nome, linha), ...(c.falta === true && { falta: true }) }))
  .filter((c) => c.nome).slice(0, LIMITES.cores);

export function limparPedido(x: unknown): PedidoDeAmostra {
  const p = objeto(x), material = texto(p.material, LIMITES.material);
  return { marca: texto(p.marca, LIMITES.marca), ...(material && { material }), linha: linhaCompleta({ material, linha: texto(p.linha, LIMITES.linha + LIMITES.material + 1) }), cores: limparCores(p.cores, '').map(({ nome, sku }) => ({ nome, sku })), capas: p.capas !== false };
}

/** Dá para gerar: tem marca, linha e pelo menos uma peça. */
export const pedidoCompleto = (p: PedidoDeAmostra): boolean => p.marca !== '' && p.linha !== '' && (p.capas || p.cores.length > 0);

/** O Bambu Studio não abre mais mesas do que isto. */
export const MESAS_NO_FATIADOR = 36;
/** Junta o que pode ir na mesma mesa: cada tipo de plástico pede uma temperatura. */
export function porMaterial<T extends { linha: string; material?: string }>(itens: readonly T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const x of itens) {
    const tipo = chaveDeTexto(x.material || materialPelaLinha(x.linha) || x.linha);
    grupos.set(tipo, [...(grupos.get(tipo) ?? []), x]);
  }
  return [...grupos.values()];
}

/** Guarda as quebras de linha, que são do usuário. */
const textoLongo = (x: unknown): string => (typeof x === 'string' ? x : '').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]|\p{Cs}/gu, '').slice(0, LIMITES.observacoes).trim();
/** As que ficaram vazias saem. */
function limparAnotacoes(p: Record<string, unknown>): Pick<Paleta, 'infos' | 'observacoes'> {
  const lidas = objeto(p.infos), infos = Object.fromEntries(INFOS.map((i) => [i, texto(lidas[i], LIMITES.info)]).filter(([, v]) => v)), observacoes = textoLongo(p.observacoes);
  return { ...(Object.keys(infos).length > 0 && { infos }), ...(observacoes && { observacoes }) };
}
/** Só números, como "190-230", ganham o °C. O resto fica como foi escrito. */
export const comUnidade = (info: InfoDaPaleta, valor: string): string => {
  const unidade = info === 'bico' || info === 'mesa' ? '°C' : info === 'velocidade' ? 'mm/s' : '';
  return unidade && /^\d+(?:[.,]\d+)?(?:\s*(?:-|–|~|a|to|e)\s*\d+(?:[.,]\d+)?)?$/i.test(valor.trim()) ? `${valor.trim()} ${unidade}` : valor;
};

/** Uma paleta sem nada escrito sai. Fica em ordem de marca e linha. */
export function limparPaletas(x: unknown): Paleta[] {
  const vistas = new Set<string>();
  return (Array.isArray(x) ? x : []).map(objeto).flatMap((p) => {
    const linha = texto(p.linha, LIMITES.linha), limpa: Paleta = { id: texto(p.id, 60), marca: texto(p.marca, LIMITES.marca), material: typeof p.material === 'string' ? texto(p.material, LIMITES.material) : materialPelaLinha(linha), linha, cores: limparCores(p.cores, linha), ...limparAnotacoes(p) };
    if (!limpa.id || vistas.has(limpa.id) || !(limpa.marca || limpa.material || limpa.linha || limpa.cores.length || limpa.infos || limpa.observacoes)) return [];
    vistas.add(limpa.id);
    return [limpa];
  }).sort((a, b) => a.marca.localeCompare(b.marca) || linhaCompleta(a).localeCompare(linhaCompleta(b)));
}

export interface MarcaEmFalta { marca: string; linhas: { id: string; linha: string; /** A posição na paleta vai junto. */ cores: (CorDoFilamento & { onde: number })[] }[] }
/** As cores que acabaram, por marca e linha. Recebe as paletas já em ordem. */
export function emFalta(paletas: readonly Paleta[]): MarcaEmFalta[] {
  const marcas = new Map<string, MarcaEmFalta>();
  for (const { id, marca, material, linha, cores } of paletas) {
    const faltam = cores.flatMap((c, onde) => (c.falta ? [{ ...c, onde }] : [])), chave = marca.toLowerCase();
    if (!faltam.length) continue;
    if (!marcas.has(chave)) marcas.set(chave, { marca, linhas: [] });
    marcas.get(chave)!.linhas.push({ id, linha: linhaCompleta({ material, linha }), cores: faltam });
  }
  return [...marcas.values()];
}

/** Uma lista colada, como "Red, Blue, Dark Gray", vira várias cores. */
export const separarCores = (colado: string): string[] => colado.split(/[,;\r\n\t]+/).map((x) => texto(x, LIMITES.cor)).filter(Boolean);

const CONHECIDAS: readonly (readonly [string, RegExp])[] = [
  ['#f4f4f0', /\b(white|branc[oa]|blanc[oa]|ivory|marfim)\b/], ['#1b1b1d', /\b(black|pret[oa]|negr[oa]|onyx|charcoal)\b/], ['#b9bcc0', /\b(silver|prata|plata)\b/], ['#8e9196', /\b(gr[ae]y|cinza|gris)\b/],
  ['#c9302c', /\b(red|vermelh[oa]|roj[oa]|scarlet|crimson)\b/], ['#7d1f2b', /\b(maroon|burgundy|vinho|bordo)\b/], ['#f07a22', /\b(orange|laranja|naranja|tangerine)\b/], ['#f5c92b', /\b(yellow|amarel[oa]|amarill[oa])\b/],
  ['#c9a13b', /\b(gold|golden|dourad[oa]|dorad[oa])\b/], ['#a8713a', /\b(bronze|copper|cobre|caramel|caramelo)\b/], ['#74492d', /\b(brown|marrom|marron|chocolate|cocoa|walnut|coffee|cafe)\b/], ['#d8c3a0', /\b(beige|bege|beis|tan|cream|creme|wood|madeira|madera|birch|oak)\b/],
  ['#2f9a4b', /\b(green|verde)\b/], ['#a9d63c', /\b(lime|lima)\b/], ['#8fd8bd', /\b(mint|menta)\b/], ['#1fa7a0', /\b(teal|turquoise|turquesa)\b/], ['#21b3d6', /\b(cyan|ciano|cian)\b/],
  ['#2a62c4', /\b(blue|azul)\b/], ['#1d2f5f', /\b(navy|marinho|marino)\b/], ['#7a48b5', /\b(purple|violet|violeta|rox[oa]|morad[oa]|purpura)\b/], ['#b49ad8', /\b(lavender|lavanda|lilac|lilas|lila)\b/], ['#cf2f8c', /\b(magenta)\b/], ['#f09ab8', /\b(pink|rosa|sakura|rose)\b/],
];

const ACABAMENTOS: readonly (readonly [Efeito, RegExp])[] = [
  ['brilhaNoEscuro', /\b(glow|e?luminous|noctilucent|fosforescente|brilha no escuro|brilla en la oscuridad)\b/], ['galaxia', /\b(galaxy|galaxia|nebula|cosmic|cosmico|starry|starlight)\b/], ['glitter', /\b(glitter|sparkle|sparkling|e?twinkling|shimmer|purpurina)\b/],
  ['pedra', /\b(e?marble|marmore|marmol|e?stone|sandstone|pedra|piedra|granite|granito|terrazzo|rock|rocha|basalt|basalto|concrete|concreto)\b/], ['madeira', /\b(e?wood|woodfill|bamboo|madeira|madera|walnut|nogueira|oak|carvalho|birch)\b/],
  ['transparente', /\b(transparent|transparente|translucent|see through|translucido|translucida|clear|crystal|cristal)\b/], ['carbono', /\b(carbon|carbono|cf|cf10|cf15|cf20)\b/], ['silk', /\b(e?silk|silky|satin|seda|sedoso)\b/],
  ['metalico', /\b(e?metal|metalfill|metallic|metalic|metalico|metalizado)\b/], ['fosco', /\b(e?matte|matt|fosco|fosca|mate)\b/],
];
/** Um palpite pelo nome da cor e, sem nada nele, pelo da linha, como "PLA Silk". */
export function efeitoPeloNome(nome: string, linha: string): Efeito {
  const acha = (x: string): Efeito | undefined => ACABAMENTOS.find(([, r]) => r.test(chaveDeTexto(x)))?.[0];
  return acha(nome) ?? acha(linha) ?? 'normal';
}

/** Um palpite pelo nome, que o usuário pode trocar. A última cor citada vale mais: "Blue Gray" é um cinza. */
export function corPeloNome(nome: string): string {
  const limpo = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const [melhor] = CONHECIDAS.map(([cor, r]) => ({ cor, onde: limpo.search(r) })).filter((x) => x.onde >= 0).sort((a, b) => b.onde - a.onde);
  if (!melhor) return COR_PADRAO;
  const alvo = /\b(dark|escur[oa]|oscur[oa])\b/.test(limpo) ? 0 : /\b(light|clar[oa]|ice|sky|baby)\b/.test(limpo) ? 255 : null;
  return alvo === null ? melhor.cor : `#${[1, 3, 5].map((i) => Math.round(parseInt(melhor.cor.slice(i, i + 2), 16) * 0.6 + alvo * 0.4).toString(16).padStart(2, '0')).join('')}`;
}
