import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Arquivo, Projeto, TipoArquivo, Versao } from '../shared/tipos';

/** Pastas que nunca são lidas. As ocultas (começam com ponto ou cifrão) também ficam de fora. */
export const IGNORAR: ReadonlySet<string> = new Set(['node_modules', 'temp', 'tmp', 'system volume information']);
/** Nomes que só dizem o que há dentro, como nos pacotes baixados: o projeto é a pasta de cima. */
const GENERICAS: ReadonlySet<string> = new Set(['files', 'file', 'stl', 'stls', '3mf', 'model', 'models', 'modelo', 'modelos', 'arquivo', 'arquivos', 'archivos', 'parts', 'pecas', 'peças', 'piezas']);
const VERSAO = /^(v|ver|vers[aã]o|version|versi[oó]n|rev)[\s._-]*\d+(?=$|[\s._-])/i;
const STL = /\.stl$/i;
const MODELO = /\.(stl|3mf)$/i;
export const DOCUMENTO = /\.(pdf|html?|txt|png|jpe?g|webp)$/i;
const GUIA = /\.md$/i;
const DADOS = 'projeto.json';
const PROFUNDIDADE_MAXIMA = 10;
const AO_MESMO_TEMPO = 32;

interface Pasta { nome: string; caminho: string; arquivos: string[]; filhas: Pasta[]; temModelo: boolean }
interface DadosProjeto { nome?: unknown; descricao?: unknown; nota?: unknown; versoes?: Record<string, { estado?: unknown; resumo?: unknown } | undefined> }
interface Achado { caminho: string; relativo: string }

const ordenar = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });
const texto = (x: unknown): string => (typeof x === 'string' ? x : '');
const generica = (p: Pasta): boolean => GENERICAS.has(p.nome.toLowerCase());
export const ignorada = (nome: string): boolean => /^[.$]/.test(nome) || IGNORAR.has(nome.toLowerCase());
export const tipoDe = (nome: string): TipoArquivo => (MODELO.test(nome) ? 'modelo' : GUIA.test(nome) ? 'guia' : DOCUMENTO.test(nome) ? 'documento' : 'outro');

export async function emLotes<T, R>(itens: readonly T[], fazer: (item: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = [];
  for (let i = 0; i < itens.length; i += AO_MESMO_TEMPO) saida.push(...(await Promise.all(itens.slice(i, i + AO_MESMO_TEMPO).map(fazer))));
  return saida;
}

/** O que distingue um arquivo sem ler o conteúdo. Dois arquivos podem ter o mesmo tamanho e a mesma data. */
export async function medir(caminho: string): Promise<Pick<Arquivo, 'bytes' | 'modificado' | 'id'>> {
  const s = await stat(caminho, { bigint: true });
  return { bytes: Number(s.size), modificado: Number(s.mtimeNs) / 1e6, id: String(s.ino) };
}

async function lerPasta(caminho: string, nivel = 0): Promise<Pasta> {
  // Uma pasta sem permissão conta como vazia e não derruba as outras.
  const itens = await readdir(caminho, { withFileTypes: true }).catch(() => []);
  const arquivos = itens.filter((i) => i.isFile() && !i.name.startsWith('.')).map((i) => i.name).sort(ordenar), filhas: Pasta[] = [];
  if (nivel < PROFUNDIDADE_MAXIMA) for (const i of itens.filter((x) => x.isDirectory() && !ignorada(x.name)).sort((a, b) => ordenar(a.name, b.name))) filhas.push(await lerPasta(join(caminho, i.name), nivel + 1));
  return { nome: basename(caminho) || caminho, caminho, arquivos, filhas, temModelo: arquivos.some((a) => MODELO.test(a)) || filhas.some((f) => f.temModelo) };
}

const diretos = (p: Pasta): Achado[] => p.arquivos.filter((a) => a !== DADOS).map((a) => ({ caminho: join(p.caminho, a), relativo: a }));
const todos = (p: Pasta, antes = ''): Achado[] => [...diretos(p).map((a) => ({ ...a, relativo: antes + a.relativo })), ...p.filhas.flatMap((f) => todos(f, `${antes}${f.nome}/`))];

async function montarVersao(pasta: string, caminho: string, achados: Achado[], dados: DadosProjeto): Promise<Versao> {
  const arquivos = (await emLotes(achados, async ({ caminho: c, relativo }) => {
    const m = await medir(c).catch(() => null);
    return m && { nome: relativo, caminho: c, ...m, tipo: tipoDe(c), tags: [] };
  })).filter((a) => a !== null);
  const modelos = arquivos.filter((a) => a.tipo === 'modelo'), info = dados.versoes?.[pasta];
  return { pasta, caminho, arquivos, estado: texto(info?.estado), resumo: texto(info?.resumo), capa: (modelos.find((a) => STL.test(a.nome)) ?? modelos[0])?.caminho ?? null };
}

async function lerDados(p: Pasta): Promise<{ dados: DadosProjeto; comErro: boolean }> {
  if (!p.arquivos.includes(DADOS)) return { dados: {}, comErro: false };
  try {
    const lido: unknown = JSON.parse((await readFile(join(p.caminho, DADOS), 'utf8')).replace(/^\uFEFF/, ''));
    return { dados: lido && typeof lido === 'object' ? lido : {}, comErro: false };
  } catch {
    return { dados: {}, comErro: true };
  }
}

/**
 * Descobre os projetos de uma pasta, qualquer que seja a organização dela:
 * 1. tem projeto.json, ou suas pastas são versões (v1, v02-novo, rev 3): é um projeto com versões.
 *    Outras pastas podem estar junto, como "extras", desde que sejam minoria;
 * 2. os modelos estão em pastas como "files" ou "stl": é um projeto só, com tudo dentro;
 * 3. tem modelos soltos: é um projeto. As pastas de dentro são outros projetos.
 */
async function interpretar(p: Pasta, grupo: string, pai: string, raiz = false): Promise<Projeto[]> {
  if (!p.temModelo) return [];
  const filhas = p.filhas.filter((f) => f.temModelo), { dados, comErro } = await lerDados(p);
  const deVersao = filhas.filter((f) => VERSAO.test(f.nome)).length;
  // Na pasta escolhida, que costuma juntar projetos variados, a mistura não basta.
  const comVersoes = p.arquivos.includes(DADOS) || (deVersao > 0 && deVersao === filhas.length) || (!raiz && deVersao > 1 && deVersao > filhas.length / 2);
  const soltos = p.arquivos.some((a) => MODELO.test(a)), pacote = !comVersoes && filhas.length > 0 && filhas.every(generica);
  const projeto = (versoes: Versao[]): Projeto => ({
    caminho: p.caminho, grupo, versoes, dadosComErro: comErro,
    nome: texto(dados.nome) || (generica(p) && pai ? pai : p.nome), descricao: texto(dados.descricao), nota: texto(dados.nota),
  });
  if (comVersoes) {
    const versoes = await Promise.all(filhas.map((f) => montarVersao(f.nome, f.caminho, todos(f), dados)));
    if (soltos) versoes.push(await montarVersao('', p.caminho, diretos(p), dados));
    return [projeto(versoes)];
  }
  if (pacote) return [projeto([await montarVersao('', p.caminho, todos(p), dados)])];
  const daqui = soltos ? [projeto([await montarVersao('', p.caminho, diretos(p), dados)])] : [];
  const dentro: Projeto[] = [];
  for (const f of filhas) dentro.push(...(await interpretar(f, grupo, p.nome)));
  return [...daqui, ...dentro];
}

export async function varrer(raiz: string): Promise<Projeto[]> {
  const p = await lerPasta(raiz);
  const inteira = await interpretar(p, p.nome, '', true);
  // Projetos a dois níveis ou mais ficam no grupo da primeira pasta. Os outros, no da pasta escolhida.
  const primeiras = p.filhas.map((f) => ({ nome: f.nome, dentro: join(f.caminho, 'x').slice(0, -1) }));
  return inteira.map((x) => ({ ...x, grupo: primeiras.find((f) => x.caminho.startsWith(f.dentro))?.nome ?? x.grupo }));
}
