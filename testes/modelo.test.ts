import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { lerModelo, type Triangulos } from '../src/renderer/src/modelo/ler';
import { montar } from '../src/renderer/src/modelo/montar';

/** Caixa fechada, com o canto em `onde`. */
function caixa(onde: readonly number[], lados: readonly number[]): number[] {
  const p = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((c) => c.map((x, e) => onde[e] + x * lados[e]));
  return [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7].flatMap((i) => p[i]);
}

function stlBinario(v: number[], sobra = 0): Uint8Array<ArrayBuffer> {
  const n = v.length / 9, b = new Uint8Array(84 + 50 * n + sobra), d = new DataView(b.buffer);
  d.setUint32(80, n, true);
  v.forEach((x, i) => d.setFloat32(84 + 50 * Math.floor(i / 9) + 12 + 4 * (i % 9), x, true));
  return b;
}

function stlDeTexto(v: number[]): Uint8Array<ArrayBuffer> {
  let s = 'solid teste\n';
  for (let i = 0; i < v.length; i += 3) s += `vertex ${v[i]} ${v[i + 1]} ${v[i + 2]}\n`;
  return new Uint8Array(new TextEncoder().encode(s));
}

const malha = '<mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="2" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh>';
const m3mf = (arquivos: Record<string, string>): Uint8Array<ArrayBuffer> => new Uint8Array(zipSync(Object.fromEntries(Object.entries(arquivos).map(([k, x]) => [k, strToU8(x)]))));
const medidas = (b: Uint8Array<ArrayBuffer>): number[] => montar(lerModelo('a.3mf', b)).medidas.map((x) => Math.round(x * 1000) / 1000);

test('lê STL binário, de texto e com bytes sobrando', () => {
  const v = caixa([0, 0, 0], [1, 2, 3]);
  for (const b of [stlBinario(v), stlBinario(v, 2), stlDeTexto(v)]) expect([...lerModelo('a.stl', b)]).toEqual(v);
});

test('recusa um STL cortado ou vazio', () => {
  for (const b of [stlBinario(caixa([0, 0, 0], [1, 1, 1])).slice(0, 200), new Uint8Array()]) expect(() => montar(lerModelo('a.stl', b))).toThrow();
});

test('converte as unidades do 3MF para milímetros', () => {
  const com = (unidade: string) => m3mf({ '3D/3dmodel.model': `<model${unidade}><resources><object id="1">${malha}</object></resources><build><item objectid="1"/></build></model>` });
  expect(medidas(com(''))).toEqual([1, 2, 0]);
  expect(medidas(com(' unit="millimeter"'))).toEqual([1, 2, 0]);
  expect(medidas(com(' unit="inch"'))).toEqual([25.4, 50.8, 0]);
});

test('monta componentes de outro arquivo, com posição na unidade certa', () => {
  const b = m3mf({
    '3D/partes/a.model': `<model unit="millimeter"><resources><object id="7">${malha}</object></resources></model>`,
    '3D/3dmodel.model': '<model unit="centimeter"><resources><object id="1"><components><component p:path="/3D/partes/a.model" objectid="7"/><component p:path="/3D/partes/a.model" objectid="7" transform="1 0 0 0 1 0 0 0 1 1 0 0"/></components></object></resources><build><item objectid="1"/></build></model>',
  });
  expect(medidas(b)).toEqual([11, 2, 0]);
});

test('separa peças empilhadas sem deixar nenhuma encostar', () => {
  const p = montar(new Float32Array([...caixa([0, 0, 0], [10, 10, 10]), ...caixa([2, 2, 10], [6, 6, 10])]) as Triangulos);
  expect(p.pecas).toBe(2);
  const faixa = (de: number): [number, number] => { const z = Array.from({ length: 36 }, (_, i) => p.posicoes[3 * (de + i) + 2] + p.deslocamentos[3 * (de + i) + 2]); return [Math.min(...z), Math.max(...z)]; };
  expect(faixa(36)[0]).toBeGreaterThan(faixa(0)[1]);
});

test('não separa peça única, nem quando é só para a capa', () => {
  const uma = new Float32Array(caixa([0, 0, 0], [10, 10, 10])) as Triangulos, duas = new Float32Array([...uma, ...caixa([2, 2, 10], [6, 6, 10])]) as Triangulos;
  expect(montar(uma).pecas).toBe(1);
  const inteira = montar(duas), capa = montar(duas, false);
  expect([inteira.pecas, capa.pecas]).toEqual([2, 1]);
  expect(capa.posicoes).toEqual(inteira.posicoes);
  expect(capa.normais).toEqual(inteira.normais);
});

test('junta os triângulos de cada corpo, inclusive os finos', () => {
  const a = caixa([0, 0, 0], [10, 10, 10]), fina = caixa([2, 2, 10.5], [6, 6, 0.5]);
  const misturado = Array.from({ length: 12 }, (_, t) => [...a.slice(9 * t, 9 * t + 9), ...fina.slice(9 * t, 9 * t + 9)]).flat();
  const p = montar(new Float32Array(misturado) as Triangulos);
  expect(p.corpos).toEqual([[0, 36], [36, 36]]);
  const altura = (de: number): number => { const z = Array.from({ length: 36 }, (_, i) => p.posicoes[3 * (de + i) + 2]); return Math.max(...z) - Math.min(...z); };
  expect([altura(0), altura(36)]).toEqual([10, 0.5]);
});
