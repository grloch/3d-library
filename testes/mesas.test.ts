import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { lerMesas, montarMesas } from '../src/renderer/src/modelo/mesas';

const m3mf = (arquivos: Record<string, string>): Uint8Array<ArrayBuffer> => new Uint8Array(zipSync(Object.fromEntries(Object.entries(arquivos).map(([k, x]) => [k, strToU8(x)]))));
/** Um tetraedro de 10 mm por objeto, com o canto na origem. */
const objeto = (id: number, nome: string): string => `<object id="${id}" name="${nome}"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/></vertices><triangles><triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="1" v3="3"/><triangle v1="0" v2="3" v3="2"/><triangle v1="1" v2="2" v3="3"/></triangles></mesh></object>`;
const item = (id: number, x: number, y: number, z = 0): string => `<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${x} ${y} ${z}"/>`;
const modelo = (itens: string): string => `<model unit="millimeter"><resources>${objeto(1, 'base')}${objeto(2, 'tampa &amp; pino')}</resources><build>${itens}</build></model>`;
const nomes = (b: Uint8Array): string[][] => lerMesas(b).map((m) => m.itens.map((x) => x.nome));

test('descobre as mesas pela posição das peças, na ordem do fatiador', () => {
  // Duas colunas e duas linhas: a segunda linha fica para baixo.
  const b = m3mf({ '3D/3dmodel.model': modelo(item(2, 100, -200) + item(1, 400, 100) + item(1, 20, 20) + item(2, 200, 200)) });
  expect(nomes(b)).toEqual([['base', 'tampa & pino'], ['base'], ['tampa & pino']]);
});

test('põe em uma mesa só o que não segue a grade', () => {
  const mesas = lerMesas(m3mf({ '3D/3dmodel.model': modelo(item(1, -200, 0) + item(2, 0, 0)) }));
  expect(mesas).toHaveLength(1);
  expect(mesas[0].canto).toEqual([-95 - 128, 5 - 128]);
});

test('usa as mesas e o tamanho gravados pelo fatiador', () => {
  const dela = (id: number, n: number): string => `<model_instance><metadata key="object_id" value="${id}"/><metadata key="instance_id" value="${n}"/></model_instance>`;
  const b = m3mf({
    '3D/3dmodel.model': modelo(item(1, 10, 10) + item(1, 230, 10) + item(2, 30, 30)),
    'Metadata/model_settings.config': `<config><object id="1"><metadata key="name" value="Base nova"/><part id="1"><metadata key="name" value="outra"/></part></object><plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="Teste"/>${dela(1, 0)}${dela(2, 0)}</plate><plate><metadata key="plater_id" value="2"/>${dela(1, 1)}</plate><plate><metadata key="plater_id" value="3"/></plate></config>`,
    'Metadata/project_settings.config': JSON.stringify({ printable_area: ['0x0', '180x0', '180x170', '0x170'] }),
  });
  expect(nomes(b)).toEqual([['Base nova', 'tampa & pino'], ['Base nova']]);
  expect(lerMesas(b).map((m) => [m.nome, m.lados, m.canto.map((x) => x + 0)])).toEqual([['Teste', [180, 170], [0, 0]], ['', [180, 170], [216, 0]]]);
});

test('desenha as mesas de vários arquivos lado a lado, com as peças apoiadas', () => {
  const um = m3mf({ '3D/3dmodel.model': modelo(item(1, 0, 0, 5) + item(1, 246, 246, -3)) });
  const p = montarMesas([{ nome: 'C:\\x\\a.3mf', bytes: um }, { nome: 'b.3mf', bytes: um }]);
  expect(p.mesas.map((m) => [m.arquivo, m.pecas])).toEqual([['a.3mf', ['base ×2']], ['b.3mf', ['base ×2']]]);
  const faixa = ([de, n]: [number, number], e: number): number[] => { const v = Array.from({ length: n }, (_, i) => p.posicoes[3 * (de + i) + e]); return [Math.min(...v), Math.max(...v)].map(Math.round); };
  for (const m of p.mesas) {
    expect(faixa(m.modelo, 0)).toEqual(faixa(m.chao, 0));
    expect(faixa(m.modelo, 1)).toEqual(faixa(m.chao, 1));
    expect(faixa(m.modelo, 2)).toEqual([0, 10]);
  }
  expect(faixa(p.mesas[0].chao, 0)[1]).toBeLessThan(faixa(p.mesas[1].chao, 0)[0]);
  expect(p.posicoes.length).toBe(3 * p.vertices);
});

test('recusa um 3MF sem peças', () => expect(() => montarMesas([{ nome: 'a.3mf', bytes: m3mf({ '3D/3dmodel.model': '<model/>' }) }])).toThrow());
