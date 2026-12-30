import { type Arquivo3mf, abrir3mf, triangulosDosItens } from './ler';
import { montar } from './montar';
import type { Mesa, Peca, Vetor } from './tipos';

/** Mesa usada quando o arquivo não diz o tamanho: a das Bambu Lab A1, P1 e X1. */
const LADOS_PADRAO: Lados = [256, 256];
/** O Bambu Studio e o Orca põem as mesas em uma grade, com um quinto da mesa de espaço entre elas. */
const PASSO = 1.2;
/** Quanto uma peça pode passar da borda e ainda contar como dentro da mesa, em mm. */
const TOLERANCIA = 2;
const ESPACO_NA_TELA = 1.12;
const QUADRICULADO = 32;
/** O chão fica um pouco abaixo das peças, para as faces de baixo não piscarem. */
const FUNDURA = { chao: -0.6, linhas: -0.3 } as const;

type Lados = [number, number];
interface Item { id: string; nome: string; tris: number[]; min: Vetor; max: Vetor }
interface Arrumada { nome: string; itens: Item[]; lados: Lados; canto: Lados }

const contar = (nomes: string[]): string[] => [...Map.groupBy(nomes.filter(Boolean), (n) => n)].map(([n, x]) => (x.length > 1 ? `${n} ×${x.length}` : n));
const decodificar = (t: string): string => t.replace(/&(quot|apos|lt|gt|amp);/g, (_, e: string) => ({ quot: '"', apos: "'", lt: '<', gt: '>', amp: '&' })[e]!);
const chaves = (xml: string): Map<string, string> => new Map([...xml.matchAll(/<metadata\s+key="([^"]*)"\s+value="([^"]*)"/g)].map((m) => [m[1], decodificar(m[2])]));

function ladosDaMesa(projeto: string | undefined): Lados {
  try {
    const area = (JSON.parse(projeto ?? '{}') as { printable_area?: unknown }).printable_area;
    const pontos = (Array.isArray(area) ? area : []).map((p) => String(p).split('x').map(Number));
    const lados = [0, 1].map((e) => Math.max(...pontos.map((p) => p[e])) - Math.min(...pontos.map((p) => p[e]))) as Lados;
    return lados.every((x) => Number.isFinite(x) && x > 0) ? lados : LADOS_PADRAO;
  } catch { return LADOS_PADRAO; }
}

function lerItens(a: Arquivo3mf): Item[] {
  const nomes = new Map([...(a.ajustes ?? '').matchAll(/<object\s+id="([^"]*)"[^>]*>([\s\S]*?)(?:<part\b|<\/object>)/g)].map((m) => [m[1], chaves(m[2]).get('name') ?? '']));
  return a.itens.map((uso) => {
    const tris = triangulosDosItens(a, [uso]), min: Vetor = [Infinity, Infinity, Infinity], max: Vetor = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tris.length; i++) { const e = i % 3; if (tris[i] < min[e]) min[e] = tris[i]; if (tris[i] > max[e]) max[e] = tris[i]; }
    return { id: uso.id, nome: nomes.get(uso.id) || decodificar(a.objetos.get(uso.chave)?.nome ?? ''), tris, min, max };
  }).filter((x) => x.tris.length);
}

/** As mesas como o fatiador gravou: quais peças ficam em cada uma. */
function mesasGravadas(ajustes: string, itens: Item[], lados: Lados): Arrumada[] {
  const mesas = [...ajustes.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((m) => m[1]), colunas = Math.ceil(Math.sqrt(mesas.length));
  return mesas.map((xml, i) => ({
    nome: chaves(xml.split('<model_instance>')[0]).get('plater_name') ?? '', lados,
    canto: [(i % colunas) * lados[0] * PASSO, -Math.floor(i / colunas) * lados[1] * PASSO] as Lados,
    itens: [...xml.matchAll(/<model_instance>([\s\S]*?)<\/model_instance>/g)].flatMap((m) => { const c = chaves(m[1]); return itens.filter((x) => x.id === c.get('object_id'))[Number(c.get('instance_id') ?? 0)] ?? []; }),
  })).filter((m) => m.itens.length);
}

/** Sem a lista das mesas, a posição das peças diz em qual lugar da grade cada uma está. */
function mesasPelaPosicao(itens: Item[], lados: Lados): Arrumada[] {
  const lugar = (x: Item): Lados => [Math.round(((x.min[0] + x.max[0] - lados[0]) / 2) / (lados[0] * PASSO)), Math.round((lados[1] - x.min[1] - x.max[1]) / 2 / (lados[1] * PASSO))];
  const grade = Map.groupBy(itens, (x) => lugar(x).join());
  const mesas = [...grade.values()].map((dela): Arrumada & { ordem: Lados } => { const [c, l] = lugar(dela[0]); return { nome: '', itens: dela, lados, canto: [c * lados[0] * PASSO, -l * lados[1] * PASSO], ordem: [l, c] }; });
  const cabe = mesas.every((m) => m.ordem.every((x) => x >= 0) && m.itens.every((x) => [0, 1].every((e) => x.min[e] >= m.canto[e] - TOLERANCIA && x.max[e] <= m.canto[e] + lados[e] + TOLERANCIA)));
  if (cabe) return mesas.sort((a, b) => a.ordem[0] - b.ordem[0] || a.ordem[1] - b.ordem[1]);
  // As posições não seguem a grade. Tudo vai para o meio de uma mesa só, como o fatiador faz ao importar.
  const meio = [0, 1].map((e) => (Math.min(...itens.map((x) => x.min[e])) + Math.max(...itens.map((x) => x.max[e]))) / 2);
  return [{ nome: '', itens, lados, canto: [meio[0] - lados[0] / 2, meio[1] - lados[1] / 2] }];
}

export function lerMesas(bytes: Uint8Array): Arrumada[] {
  const a = abrir3mf(bytes), itens = lerItens(a), lados = ladosDaMesa(a.projeto);
  if (!itens.length) return [];
  const gravadas = mesasGravadas(a.ajustes ?? '', itens, lados);
  return gravadas.length ? gravadas : mesasPelaPosicao(itens, lados);
}

/** Junta as mesas de um ou mais 3MF em um desenho só, lado a lado. */
export function montarMesas(arquivos: readonly { nome: string; bytes: Uint8Array }[]): Peca {
  const todas = arquivos.flatMap((a) => lerMesas(a.bytes).map((m) => ({ ...m, arquivo: a.nome.split(/[\\/]/).at(-1)! })));
  if (!todas.length) throw new Error('O arquivo não tem nenhuma peça.');
  const colunas = Math.ceil(Math.sqrt(todas.length)), linhas = Math.ceil(todas.length / colunas);
  const vao = [0, 1].map((e) => Math.max(...todas.map((m) => m.lados[e])) * ESPACO_NA_TELA) as Lados;
  const prontas = todas.map((m, i) => {
    const v = new Float32Array(m.itens.reduce((s, x) => s + x.tris.length, 0)), min = [0, 1].map((e) => Math.min(...m.itens.map((x) => x.min[e]))), max = [0, 1].map((e) => Math.max(...m.itens.map((x) => x.max[e])));
    let o = 0;
    // O fatiador apoia cada peça na mesa.
    for (const x of m.itens) for (let k = 0; k < x.tris.length; k++) v[o++] = x.tris[k] - (k % 3 === 2 ? x.min[2] : 0);
    const altura = Math.max(...m.itens.map((x) => x.max[2] - x.min[2])), peca = montar(v, false);
    const centro: Lados = [((i % colunas) - (colunas - 1) / 2) * vao[0], ((linhas - 1) / 2 - Math.floor(i / colunas)) * vao[1]];
    return { m, peca, altura, centro, onde: [centro[0] + (min[0] + max[0]) / 2 - m.canto[0] - m.lados[0] / 2, centro[1] + (min[1] + max[1]) / 2 - m.canto[1] - m.lados[1] / 2, altura / 2] };
  });

  const chao = prontas.map(({ m, centro }) => desenharChao(centro, m.lados)), alta = Math.max(...prontas.map((p) => p.altura));
  const total = prontas.reduce((s, p) => s + p.peca.vertices, 0) + chao.reduce((s, c) => s + (c.face.length + c.linhas.length) / 3, 0);
  const posicoes = new Float32Array(3 * total), normais = new Float32Array(3 * total), mesas: Mesa[] = [];
  let n = 0;
  const guardar = (v: ArrayLike<number>, normal: ArrayLike<number> | null, onde: readonly number[]): [number, number] => {
    const inicio = n;
    for (let i = 0; i < v.length; i++) { posicoes[3 * n + i] = v[i] + onde[i % 3]; normais[3 * n + i] = normal ? normal[i] : i % 3 === 2 ? 1 : 0; }
    n += v.length / 3;
    return [inicio, v.length / 3];
  };
  prontas.forEach(({ m, peca, centro, onde, altura }, i) => mesas.push({
    arquivo: m.arquivo, nome: m.nome, pecas: contar(m.itens.map((x) => x.nome)), lados: m.lados, centro: [centro[0], centro[1], altura / 2], raio: Math.hypot(...m.lados, altura) / 2,
    modelo: guardar(peca.posicoes, peca.normais, onde), chao: guardar(chao[i].face, null, [0, 0, 0]), linhas: guardar(chao[i].linhas, null, [0, 0, 0]),
  }));
  const medidas: Vetor = [vao[0] * (colunas - 1) + vao[0] / ESPACO_NA_TELA, vao[1] * (linhas - 1) + vao[1] / ESPACO_NA_TELA, alta], raio = Math.hypot(...medidas) / 2;
  return { medidas, vertices: n, posicoes, normais, deslocamentos: new Float32Array(3 * n), raio, raioAberto: raio, meioAberto: [0, 0, 0], pecas: 1, corpos: [], mesas };
}

function desenharChao([cx, cy]: Lados, [w, d]: Lados): { face: number[]; linhas: number[] } {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - d / 2, y1 = cy + d / 2, z = FUNDURA.chao, l = FUNDURA.linhas, linhas: number[] = [];
  for (let x = 0; x < w; x += QUADRICULADO) linhas.push(x0 + x, y0, l, x0 + x, y1, l);
  for (let y = 0; y < d; y += QUADRICULADO) linhas.push(x0, y0 + y, l, x1, y0 + y, l);
  linhas.push(x1, y0, l, x1, y1, l, x0, y1, l, x1, y1, l);
  return { face: [x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], linhas };
}
