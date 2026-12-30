import { readdir, readFile, writeFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';
import { ajustarTexto, contarMesas, gerarAmostra, guardarAmostra } from '../src/main/amostra';
import { abrirFonte } from '../src/main/letras';
import { lerModelo } from '../src/renderer/src/modelo/ler';
import { lerMesas } from '../src/renderer/src/modelo/mesas';
import { comUnidade, corPeloNome, efeitoPeloNome, emFalta, FABRICANTES, juntarNomes, limparFabricantes, limparMateriais, limparPaletas, limparPedido, linhaCompleta, materialPelaLinha, pedidoCompleto, porMaterial, separarCores } from '../src/shared/amostra';
import { criar } from './criar';

const molde = await readFile('modelos/amostra-filamento.3mf'), fonte = abrirFonte('Teste', await readFile('modelos/open-sans-latin-600-normal.woff'));
const pedido = (cores: string[], capas = true, sku = '') => ({ marca: 'Bambu Lab', linha: 'PLA Basic', cores: cores.map((nome) => ({ nome, sku })), capas });
const ajustes = (b: Uint8Array): string => strFromU8(unzipSync(b)['Metadata/model_settings.config']);
const textos = (b: Uint8Array): string[] => [...ajustes(b).matchAll(/<text_info text="([^"]*)"/g)].map((m) => m[1]);

test('o molde não leva dados pessoais', () => {
  const a = unzipSync(molde);
  expect(strFromU8(a['3D/3dmodel.model'])).not.toMatch(/name="DesignerUserId">[^<]/);
  for (const [nome, dados] of Object.entries(a)) expect(strFromU8(dados), nome).not.toMatch(/[A-Z]:[\\/]Users|\/home\/|\/Users\//);
});

test('sem cores saem só as capas; com cores, uma plaquinha para cada', () => {
  const capas = gerarAmostra(molde, fonte, pedido([]));
  expect(textos(capas)).toEqual(['Bambu Lab', 'PLA Basic']);
  expect(lerMesas(capas).map((m) => m.itens.length)).toEqual([2]);

  const seis = gerarAmostra(molde, fonte, pedido(['Red', 'Blue', 'A', 'B', 'C', 'D']));
  expect(lerMesas(seis).map((m) => m.itens.map((x) => x.nome))).toEqual([['Bottom cover', 'Top cover'], ['Sample 1 - Red', 'Sample 2 - Blue', 'Sample 3 - A', 'Sample 4 - B'], ['Sample 5 - C', 'Sample 6 - D']]);
  expect(textos(seis).slice(2, 6)).toEqual(['Red', 'PLA Basic', 'Blue', 'PLA Basic']);
  expect(textos(gerarAmostra(molde, fonte, pedido(['Red'], false, '50.1')))).toEqual(['Red', 'PLA Basic', '50.1']);
});

test('toda peça fica dentro da mesa dela, com qualquer número de mesas', { timeout: 30_000 }, () => {
  for (const n of [1, 4, 5, 14]) {
    const mesas = lerMesas(gerarAmostra(molde, fonte, pedido(Array.from({ length: n }, (_, i) => `Cor ${i}`), n % 2 === 0)));
    expect(mesas.flatMap((m) => m.itens).length).toBe(n + (n % 2 ? 0 : 2));
    for (const m of mesas) for (const x of m.itens) for (const e of [0, 1]) {
      expect(x.min[e]).toBeGreaterThan(m.canto[e]);
      expect(x.max[e]).toBeLessThan(m.canto[e] + m.lados[e]);
    }
  }
});

test('os números das peças não se repetem e batem entre os arquivos', () => {
  const b = gerarAmostra(molde, fonte, pedido(['Red', 'Blue'])), a = unzipSync(b);
  const ids = Object.entries(a).filter(([n]) => n.endsWith('.model')).flatMap(([, d]) => [...strFromU8(d).matchAll(/<object id="(\d+)"/g)].map((m) => m[1]));
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ajustes(b).matchAll(/<(?:object|part) id="(\d+)"/g)].map((m) => m[1]).sort()).toEqual([...ids].sort());
  expect(lerModelo('a.3mf', b as Uint8Array<ArrayBuffer>).length).toBeGreaterThan(1000);
});

test('textos com símbolos e nomes longos', () => {
  expect(textos(gerarAmostra(molde, fonte, pedido(['Açaí & "x" <1> $&'], false)))[0]).toBe('Açaí &amp; &quot;x&quot; &lt;1&gt; $&amp;');
  expect(ajustarTexto('cor', 'Red', 6, fonte)).toEqual({ texto: 'Red', tamanho: 6 });
  const longo = ajustarTexto('cor', 'Blueberry Bubblegum', 6, fonte);
  expect(longo).toEqual({ texto: 'Blueberry\nBubblegum', tamanho: 4.8 });
  for (const nome of ['Blueberry Bubblegum', 'W'.repeat(40), 'Translucent Light Blue']) {
    const { texto, tamanho } = ajustarTexto('cor', nome, 6, fonte), xs = fonte.malha(texto, tamanho, 0.4).pontos.filter((_, i) => i % 3 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(40);
  }
  expect(fonte.falta('Red 红')).toEqual(['红']);
});

test('as letras são sólidos fechados', () => {
  for (const letra of 'ABDOPQRabdegopq0468&%@ãçéi') {
    const { faces } = fonte.malha(letra, 6, 0.4), arestas = new Set<string>();
    for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) arestas.add(`${faces[i + k]}>${faces[i + ((k + 1) % 3)]}`);
    expect(arestas.size, letra).toBe(faces.length);
    expect([...arestas].every((a) => arestas.has(a.split('>').reverse().join('>'))), letra).toBe(true);
  }
});

test('limpa o pedido e separa uma lista colada', () => {
  expect(separarCores('Jade White, Beige;\nLight  Gray,,')).toEqual(['Jade White', 'Beige', 'Light Gray']);
  const p = limparPedido({ marca: ' eSUN\n', linha: 7, cores: [{ nome: ' ' }, { nome: 'Red', sku: 1 }, null], capas: false });
  expect(p).toEqual({ marca: 'eSUN', linha: '', cores: [{ nome: 'Red', sku: '' }], capas: false });
  expect([pedidoCompleto(p), pedidoCompleto({ ...p, linha: 'PLA' }), pedidoCompleto({ ...p, linha: 'PLA', cores: [] })]).toEqual([false, true, false]);
});

test('fica só a última amostra, sem mexer em outros arquivos da pasta', async () => {
  const pasta = `${await criar({})}/amostras`;
  await guardarAmostra(pasta, new Uint8Array([1]));
  await writeFile(`${pasta}/minha.3mf`, 'x');
  await writeFile(`${pasta}/amostra-filamento-2.3mf`, 'x');
  expect(await guardarAmostra(pasta, new Uint8Array([2]))).toBe('amostra-filamento.3mf');
  expect((await readdir(pasta)).sort()).toEqual(['amostra-filamento.3mf', 'minha.3mf']);
  expect([...await readFile(`${pasta}/amostra-filamento.3mf`)]).toEqual([2]);
});

test('as paletas ficam em ordem, sem vazias nem repetidas', () => {
  const p = (id: string, marca: string, linha = '', cores: unknown[] = []) => ({ id, marca, linha, cores });
  expect(limparPaletas([p('1', 'eSUN'), p('2', ' '), p('3', 'Bambu Lab', 'PLA', [{ nome: 'Red', cor: 'x' }, { nome: '' }]), p('3', 'Outra'), 5])).toEqual([
    { id: '3', marca: 'Bambu Lab', material: 'PLA', linha: 'PLA', cores: [{ nome: 'Red', sku: '', cor: '#8e9196', efeito: 'normal' }] }, { id: '1', marca: 'eSUN', material: '', linha: '', cores: [] }]);
  expect(limparPaletas('x')).toEqual([]);
});

test('lista o que está em falta por marca e linha, na ordem das paletas', () => {
  const cor = (nome: string, falta?: unknown) => ({ nome, sku: '', cor: '#000000', falta });
  const paletas = limparPaletas([
    { id: '1', marca: 'eSUN', linha: 'PETG', cores: [cor('Red', true)] }, { id: '2', marca: 'Bambu Lab', linha: 'PLA Matte', cores: [cor('Blue', true)] },
    { id: '3', marca: 'Bambu Lab', linha: 'PLA Basic', cores: [cor('Black', false), cor('Gray', true), cor('White', 'sim')] }, { id: '4', marca: 'Voolt', linha: 'PLA', cores: [cor('Pink')] }]);
  expect(emFalta(paletas).map((m) => [m.marca, m.linhas.map((l) => [l.id, l.linha, l.cores.map((c) => [c.nome, c.onde])])])).toEqual([
    ['Bambu Lab', [['3', 'PLA Basic', [['Gray', 1]]], ['2', 'PLA Matte', [['Blue', 0]]]]], ['eSUN', [['1', 'PETG', [['Red', 0]]]]]]);
  expect(limparPedido(paletas[0]).cores).toEqual([{ nome: 'Black', sku: '' }, { nome: 'Gray', sku: '' }, { nome: 'White', sku: '' }]);
});

test('várias linhas em um arquivo: capas de cada uma e plásticos diferentes em mesas separadas', { timeout: 30_000 }, () => {
  const linha = (nome: string, cores: string[], capas = true) => ({ marca: 'Elegoo', linha: nome, cores: cores.map((c) => ({ nome: c, sku: '' })), capas });
  const pedidos = [linha('PLA', ['Clear', 'Red', 'Green']), linha('Rapid PETG', ['Blue']), linha('PLA Wood', ['Oak', 'Teak'])], arquivo = gerarAmostra(molde, fonte, ...pedidos), mesas = lerMesas(arquivo);
  expect(mesas.map((m) => m.itens.map((x) => x.nome.replace(/^Sample \d+ - /, '')))).toEqual([
    ...['PLA', 'Rapid PETG', 'PLA Wood'].map((x) => [expect.stringContaining(x), expect.stringContaining(x)]), ['PLA - Clear', 'PLA - Red', 'PLA - Green', 'PLA Wood - Oak'], ['PLA Wood - Teak'], ['Rapid PETG - Blue']]);
  expect(contarMesas(pedidos)).toBe(mesas.length);
  expect(textos(arquivo)).toEqual(['Elegoo', 'PLA', 'Elegoo', 'Rapid PETG', 'Elegoo', 'PLA Wood', 'Clear', 'PLA', 'Red', 'PLA', 'Green', 'PLA', 'Oak', 'PLA Wood', 'Teak', 'PLA Wood', 'Blue', 'Rapid PETG']);
});

test('o material sai da linha, entra na plaquinha e separa as mesas', () => {
  expect(['PLA Basic', 'Rapid PETG', 'ePLA-Matte', 'PLA+', 'PC Blend', 'PCTG', 'PET-CF', 'Nylon 6', 'Space', 'TPU 95A', '-'].map(materialPelaLinha)).toEqual(['PLA', 'PETG', 'PLA', 'PLA', 'PC', 'PCTG', 'PET', 'PA', '', 'TPU', '']);
  const l = (material: string, linha: string): string => linhaCompleta({ material, linha });
  expect([l('PLA', 'Basic'), l('PLA', 'PLA Basic'), l('PLA', '-'), l('PETG', ''), l('', 'Basic'), l('PC', 'PCTG')]).toEqual(['PLA Basic', 'PLA Basic', 'PLA', 'PETG', 'Basic', 'PC PCTG']);
  const pedido = limparPedido({ marca: 'X', material: 'PLA', linha: 'Basic', cores: [], capas: true });
  expect([pedido.linha, limparPedido(pedido)]).toEqual(['PLA Basic', pedido]);
  expect(porMaterial([{ linha: 'Matte', material: 'PLA' }, { linha: 'Matte', material: 'PETG' }, { linha: 'PLA Wood' }]).map((g) => g.length)).toEqual([2, 1]);
  expect(limparMateriais(['pla', ' PEEK ', 'peek'])).toEqual(['PEEK']);
});

test('guarda como imprimir e as observações, sem levar para a plaquinha', () => {
  const [p, q] = limparPaletas([{ id: '1', marca: 'A', infos: { bico: ' 190  a 230 ', mesa: ' ', outra: 'x' }, observacoes: ' um\r\n\r\ndois\u0000 ' }, { id: '2', marca: 'B', infos: 5, observacoes: ' ' }, { id: '3', infos: { mesa: '' } }]);
  expect([p.infos, p.observacoes]).toEqual([{ bico: '190 a 230' }, 'um\n\ndois']);
  expect(q).toEqual({ id: '2', marca: 'B', material: '', linha: '', cores: [] });
  expect(limparPaletas([p])).toEqual([p]);
  expect(limparPedido(p)).toEqual({ marca: 'A', linha: '', cores: [], capas: true });
  expect([comUnidade('bico', '190-230'), comUnidade('mesa', '60'), comUnidade('mesa', '60 °C'), comUnidade('velocidade', 'até 200'), comUnidade('velocidade', '200'), comUnidade('secagem', '8')]).toEqual(['190-230 °C', '60 °C', '60 °C', 'até 200', '200 mm/s', '8']);
});

test('os fabricantes do usuário entram em ordem, sem repetir os prontos', () => {
  expect(limparFabricantes([' Zeta  3D ', 'bambu lab', 'Ácme', 'acme', '', 7])).toEqual(['Ácme', 'Zeta 3D']);
  expect(limparFabricantes('x')).toEqual([]);
  expect(juntarNomes(FABRICANTES, ['Zeta 3D', 'ESUN'])).toEqual([...juntarNomes(FABRICANTES), 'Zeta 3D']);
  expect(limparPaletas(FABRICANTES.map((marca) => ({ id: marca, marca }))).length).toBe(FABRICANTES.length);
});

test('adivinha o acabamento pelo nome da cor e pelo da linha, e guarda o escolhido', () => {
  expect([['Branco pedra', ''], ['Gold', 'PLA Silk+'], ['White Marble', 'PLA Silk'], ['Black', 'PLA-CF'], ['Azul Translúcido', 'PETG'], ['Purple', 'PLA Galaxy'], ['Black Walnut', 'PLA Wood'], ['Green', 'Glow'], ['Red', 'PLA Matte'], ['Red', 'PLA Basic'], ['Rocket', 'PETG'], ['White', 'eMarble'], ['Gold', 'eSilk-PLA'], ['Classic Birch', 'PLA Wood'], ['Clear Black', 'PETG Translucent'], ['Iron Gray', 'PLA Metal'], ['Crimson Red', 'PLA Sparkle']].map(([n, l]) => efeitoPeloNome(n, l)))
    .toEqual(['pedra', 'silk', 'pedra', 'carbono', 'transparente', 'galaxia', 'madeira', 'brilhaNoEscuro', 'fosco', 'normal', 'normal', 'pedra', 'silk', 'madeira', 'transparente', 'metalico', 'glitter']);
  const [p] = limparPaletas([{ id: '1', linha: 'PLA Silk', cores: [{ nome: 'Red' }, { nome: 'Blue', efeito: 'normal' }, { nome: 'Pink', efeito: 'x' }] }]);
  expect(p.cores.map((c) => c.efeito)).toEqual(['silk', 'normal', 'silk']);
});

test('adivinha a cor pelo nome', () => {
  expect(corPeloNome('Blue Gray')).toBe(corPeloNome('Cinza'));
  expect(corPeloNome('Jade White')).toBe(corPeloNome('Branco'));
  expect(new Set(['Blue', 'Dark Blue', 'Light Blue', 'Xyz'].map(corPeloNome)).size).toBe(4);
});
