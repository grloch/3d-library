import { strFromU8, unzipSync } from 'fflate';

/** Triângulos soltos: 9 números por triângulo, em milímetros. */
export type Triangulos = Float32Array<ArrayBuffer>;
type Matriz = readonly number[];

interface Uso { chave: string; matriz: Matriz }
interface Objeto { nome: string; pontos: number[]; faces: number[]; partes: Uso[] }

/** Um 3MF aberto. `id` é o número que os ajustes do fatiador usam para falar do objeto. */
export interface Arquivo3mf { objetos: Map<string, Objeto>; itens: (Uso & { id: string })[]; /** Peças de cada mesa, no Bambu Studio e no Orca. */ ajustes?: string; /** Configuração da impressora, em JSON. */ projeto?: string }

const IDENTIDADE: Matriz = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const PRINCIPAL = '/3d/3dmodel.model';
const AJUSTES = 'Metadata/model_settings.config';
const PROJETO = 'Metadata/project_settings.config';
const CABECALHO_STL = 84;
const REGISTRO_STL = 50;
const NIVEIS_MAXIMOS = 20;
/** Milímetros por unidade do 3MF. */
const UNIDADES: Readonly<Record<string, number>> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
const MARCA = /<(?:\w+:)?(model|object|vertex|triangle|component|item)\b([^>]*)>/g;
const ATRIBUTO = /([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function lerModelo(nome: string, bytes: Uint8Array<ArrayBuffer>): Triangulos {
  if (!/\.3mf$/i.test(nome)) return lerStl(bytes);
  const a = abrir3mf(bytes);
  return new Float32Array(triangulosDosItens(a, a.itens));
}

function lerStl(b: Uint8Array<ArrayBuffer>): Triangulos {
  const dados = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = b.length >= CABECALHO_STL ? dados.getUint32(80, true) : 0;
  // Alguns programas deixam bytes sobrando no fim. Em um STL de texto, este número passa muito do tamanho do arquivo.
  if (n && CABECALHO_STL + REGISTRO_STL * n <= b.length) {
    const v = new Float32Array(n * 9);
    for (let t = 0; t < n; t++) for (let i = 0; i < 9; i++) v[9 * t + i] = dados.getFloat32(CABECALHO_STL + REGISTRO_STL * t + 12 + 4 * i, true);
    return v;
  }
  const v: number[] = [];
  for (const m of new TextDecoder().decode(b).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi)) v.push(Number(m[1]), Number(m[2]), Number(m[3]));
  return new Float32Array(v);
}

function matrizDe(texto: string | undefined, escala: number): Matriz {
  const m = texto?.trim().split(/\s+/).map(Number);
  return m?.length === 12 ? m.map((x, i) => (i < 9 ? x : x * escala)) : IDENTIDADE;
}

export function abrir3mf(bytes: Uint8Array): Arquivo3mf {
  const objetos = new Map<string, Objeto>();
  const itens: Arquivo3mf['itens'] = [], textos: Partial<Record<string, string>> = {};
  for (const [nome, dados] of Object.entries(unzipSync(bytes, { filter: (a) => /\.model$/i.test(a.name) || a.name === AJUSTES || a.name === PROJETO }))) {
    if (nome === AJUSTES || nome === PROJETO) { textos[nome] = strFromU8(dados); continue; }
    const aqui = `/${nome.replace(/^\/+/, '')}`.toLowerCase();
    let objeto: Objeto | null = null, escala = 1;
    for (const [, marca, texto] of strFromU8(dados).matchAll(MARCA)) {
      const a: Record<string, string> = {};
      for (const x of texto.matchAll(ATRIBUTO)) a[x[1].replace(/^.*:/, '')] = x[2] ?? x[3];
      if (marca === 'model') escala = UNIDADES[a.unit?.toLowerCase()] ?? 1;
      else if (marca === 'object') objetos.set(`${aqui}#${a.id}`, (objeto = { nome: a.name ?? '', pontos: [], faces: [], partes: [] }));
      else if (marca === 'vertex') objeto?.pontos.push(Number(a.x) * escala, Number(a.y) * escala, Number(a.z) * escala);
      else if (marca === 'triangle') objeto?.faces.push(Number(a.v1), Number(a.v2), Number(a.v3));
      else {
        const uso: Uso = { chave: `${(a.path ?? aqui).toLowerCase()}#${a.objectid}`, matriz: matrizDe(a.transform, escala) };
        if (marca === 'component') objeto?.partes.push(uso);
        else if (aqui === PRINCIPAL) itens.push({ ...uso, id: a.objectid });
      }
    }
  }
  return { objetos, itens, ajustes: textos[AJUSTES], projeto: textos[PROJETO] };
}

export function triangulosDosItens({ objetos }: Arquivo3mf, itens: readonly Uso[]): number[] {
  const v: number[] = [];
  for (const uso of itens) juntar(objetos, uso, IDENTIDADE, v, 0);
  return v;
}

function juntar(objetos: Map<string, Objeto>, uso: Uso, fora: Matriz, v: number[], nivel: number): void {
  const o = objetos.get(uso.chave);
  if (!o || nivel > NIVEIS_MAXIMOS) return;
  const u = uso.matriz;
  const m = Array.from({ length: 12 }, (_, k) => {
    const l = 3 * Math.floor(k / 3), i = k % 3;
    return u[l] * fora[i] + u[l + 1] * fora[3 + i] + u[l + 2] * fora[6 + i] + (l === 9 ? fora[9 + i] : 0);
  });
  for (const f of o.faces) {
    const x = o.pontos[3 * f], y = o.pontos[3 * f + 1], z = o.pontos[3 * f + 2];
    for (let i = 0; i < 3; i++) v.push(x * m[i] + y * m[3 + i] + z * m[6 + i] + m[9 + i]);
  }
  for (const parte of o.partes) juntar(objetos, parte, m, v, nivel + 1);
}
