import { type CorDoFilamento, linhaCompleta, type Paleta } from '../../shared/amostra';
import { en } from '../../shared/idiomas/en';
import { es } from '../../shared/idiomas/es';
import { pt } from '../../shared/idiomas/pt';
import { chaveDeTexto } from '../../shared/tags';
import type { Arquivo, Ordem, PastaDaBiblioteca, Projeto, Versao } from '../../shared/tipos';

export interface Filtros {
  busca: string;
  /** Caminho da pasta escolhida no menu. Nulo mostra tudo. */
  pasta: string | null;
  tags: string[];
}
export interface Contagem { nome: string; quantos: number }

const ATUAL = 'atual';
const comparar = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });

/** Verdadeiro para a própria pasta e tudo que fica dentro dela. */
export function dentroDe(pasta: string, caminho: string): boolean {
  const p = pasta.replaceAll('\\', '/').replace(/\/$/, ''), c = caminho.replaceAll('\\', '/');
  return c === p || c.startsWith(`${p}/`);
}
/** O nome que o usuário escreveu ou, sem ele, o da pasta no disco, mais legível. */
export const nomeDaPasta = (p: PastaDaBiblioteca): string => (p.nome === p.caminho.split(/[\\/]/).at(-1) ? nomeDoGrupo(p.nome) : p.nome);

export const tagsDaVersao = (v: Versao): string[] => [...new Map(v.arquivos.flatMap((a) => a.tags).map((x) => [chaveDeTexto(x), x])).values()].sort(comparar);
export const tagsDe = (p: Projeto): string[] => tagsDaVersao({ ...p.versoes[0], arquivos: p.versoes.flatMap((v) => v.arquivos) });
export const ehAtual = (v: Versao): boolean => v.estado.toLowerCase() === ATUAL;
/** Original primeiro, depois na ordem do nome da pasta. */
export const emOrdem = (v: Versao[]): Versao[] => v.toSorted((a, b) => Number(b.estado.toLowerCase() === 'original') - Number(a.estado.toLowerCase() === 'original') || comparar(a.pasta, b.pasta));

const NUMERADA = /^(?:v|ver|vers[aã]o|version|versi[oó]n|rev)[\s._-]*\d/i;
/** A de maior número. Pastas sem número, como "extras", só contam se não houver outra. */
export function ultimaVersao(v: Versao[]): Versao | undefined {
  const numeradas = v.filter((x) => NUMERADA.test(x.pasta));
  return numeradas.length ? numeradas.sort((a, b) => comparar(a.pasta, b.pasta)).at(-1) : emOrdem(v).at(-1);
}
export const nomeCurto = (v: Versao): string => (NUMERADA.test(v.pasta) ? v.pasta.split(/[\s-]/)[0] : v.pasta);

/** Cada palavra precisa aparecer em algum lugar do projeto. Com # na frente, só nas tags. */
export function buscar(projetos: Projeto[], busca: string): Projeto[] {
  const termos = chaveDeTexto(busca).split(/\s+/).filter((x) => x && x !== '#');
  if (!termos.length) return projetos;
  return projetos.filter((p) => {
    const tags = chaveDeTexto(p.versoes.flatMap(tagsDaVersao).join('\n'));
    const texto = chaveDeTexto([p.grupo, p.nome, p.caminho.split(/[\\/]/).at(-1), p.descricao, p.nota, ...p.versoes.flatMap((v) => [v.pasta, v.estado, v.resumo, v.remix ? 'remix' : '', ...v.marcas, ...v.arquivos.map((a) => a.nome)])].join('\n'));
    return termos.every((x) => (x.startsWith('#') ? tags.includes(x.slice(1)) : texto.includes(x) || tags.includes(x)));
  });
}

/** Com tags marcadas, sobram só as versões que têm um arquivo com todas elas. */
export function filtrar(projetos: Projeto[], { busca, pasta, tags }: Filtros): Projeto[] {
  const chaves = tags.map(chaveDeTexto);
  const comTags = !chaves.length ? projetos : projetos.map((p) => ({ ...p, versoes: p.versoes.filter((v) => v.arquivos.some((a) => { const s = new Set(a.tags.map(chaveDeTexto)); return chaves.every((c) => s.has(c)); })) })).filter((p) => p.versoes.length);
  return buscar(comTags, busca).filter((p) => pasta === null || dentroDe(pasta, p.caminho));
}

/** Por nome, do mais novo para o mais antigo, ou do maior para o menor. Empates ficam por nome. */
export function ordenar(projetos: Projeto[], ordem: Ordem): Projeto[] {
  const modelos = (p: Projeto) => p.versoes.flatMap((v) => v.arquivos.filter((a) => a.tipo === 'modelo'));
  const valor = (p: Projeto): number => (ordem === 'nome' ? 0 : modelos(p).reduce((x, a) => (ordem === 'data' ? Math.max(x, a.modificado) : x + a.bytes), 0));
  return projetos.map((p) => ({ p, v: valor(p) })).sort((a, b) => b.v - a.v || comparar(a.p.nome, b.p.nome)).map(({ p }) => p);
}

function contar(nomes: string[]): Contagem[] {
  const c = new Map<string, Contagem>();
  for (const nome of nomes) { const k = chaveDeTexto(nome), x = c.get(k); if (x) x.quantos++; else c.set(k, { nome, quantos: 1 }); }
  return [...c.values()].sort((a, b) => comparar(a.nome, b.nome));
}
export const contarTags = (projetos: Projeto[]): Contagem[] => contar(projetos.flatMap((p) => [...new Map(p.versoes.flatMap(tagsDaVersao).map((x) => [chaveDeTexto(x), x])).values()]));
export interface Grupo { pasta: PastaDaBiblioteca; lista: Projeto[] }
/** Junta os projetos pela primeira pasta dentro da escolhida. Os soltos ficam na própria pasta escolhida. */
export const agrupar = (projetos: Projeto[], arvore: PastaDaBiblioteca[]): Grupo[] => {
  const grupos = arvore.filter((p) => p.nivel < 2).map((pasta): Grupo => ({ pasta, lista: [] }));
  for (const p of projetos) grupos.findLast((g) => dentroDe(g.pasta.caminho, p.caminho))?.lista.push(p);
  return grupos.filter((g) => g.lista.length);
};

const MANUAL = /(?:^|\/)[^/]*(?:manual|instru[cç])[^/]*\.pdf$/i;
/** Com mais de um, o de nome mais curto: manual.pdf antes de manual-folha-A4.pdf. */
const manualDe = (v: Versao): Arquivo | undefined => v.arquivos.filter((a) => MANUAL.test(a.nome)).sort((a, b) => a.nome.length - b.nome.length)[0];
/** O da versão pedida ou, sem ele, o da versão mais nova que tiver algum. */
export function acharManual(p: Projeto, v: Versao): { manual: Arquivo; versao: Versao } | null {
  const versao = manualDe(v) ? v : emOrdem(p.versoes).findLast(manualDe);
  return versao ? { manual: manualDe(versao)!, versao } : null;
}
export const nomeDoGrupo = (g: string): string => (g && g[0].toUpperCase() + g.slice(1)).replace(/[-_]/g, ' ');

/** Onde a busca das paletas procura. `cor` é o nome e o SKU. */
export const ONDE_BUSCAR = ['marca', 'material', 'linha', 'cor', 'acabamento'] as const;
export type OndeBuscar = (typeof ONDE_BUSCAR)[number];
export interface FiltrosDePaletas {
  busca: string;
  onde: readonly OndeBuscar[];
  /** Mostra a lista das cores que acabaram no lugar das paletas. */
  falta: boolean;
  marca: string | null;
  material: string | null;
  /** O id da paleta. */
  linha: string | null;
}
export const SEM_FILTROS_DE_PALETAS: FiltrosDePaletas = { busca: '', onde: ONDE_BUSCAR, falta: false, marca: null, material: null, linha: null };
export const mesmoNome = (a: string, b: string): boolean => chaveDeTexto(a) === chaveDeTexto(b);

/** O nome da paleta na tela. */
export const nomeDaPaleta = (p: Paleta): string => [p.marca.trim(), linhaCompleta(p).trim()].filter(Boolean).join(' ');

/** Diz se a cor ou, sem ela, só a paleta tem todas as palavras da busca. O acabamento vale em qualquer idioma. */
export function buscaDePaletas({ busca, onde }: Pick<FiltrosDePaletas, 'busca' | 'onde'>): (p: Paleta, c?: CorDoFilamento) => boolean {
  const termos = chaveDeTexto(busca).split(/\s+/).filter(Boolean), em = (o: OndeBuscar): boolean => onde.includes(o);
  return (p, c) => {
    const texto = chaveDeTexto([em('marca') && p.marca, em('material') && p.material, em('linha') && p.linha, em('cor') && c && `${c.nome}\n${c.sku}`, em('acabamento') && c && [pt, en, es].map((i) => i.efeitos[c.efeito]).join('\n')].filter(Boolean).join('\n'));
    return termos.every((x) => texto.includes(x));
  };
}

/** As paletas escolhidas no menu que têm a busca no nome ou em alguma cor. */
export function filtrarPaletas(paletas: readonly Paleta[], filtros: FiltrosDePaletas): Paleta[] {
  const { falta, marca, material, linha } = filtros, tem = buscaDePaletas(filtros);
  const escolhidas = paletas.filter((p) => (linha !== null ? p.id === linha : marca === null || mesmoNome(p.marca, marca)) && (material === null || mesmoNome(p.material, material)));
  // Na lista do que falta, a busca vale para cada cor. As outras ficam para não mudar a posição.
  return falta ? escolhidas.map((p) => ({ ...p, cores: p.cores.map((c) => (tem(p, c) ? c : { ...c, falta: false })) })) : escolhidas.filter((p) => tem(p) || p.cores.some((c) => tem(p, c)));
}
