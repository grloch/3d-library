import { expect, test } from 'vitest';
import { alternar, mudarDeLugar } from '../src/renderer/src/fila';
import { SEM_FILTROS_DE_PALETAS, filtrarPaletas, acharManual, agrupar, buscar, contarTags, dentroDe, emOrdem, filtrar, nomeDaPasta, type OndeBuscar, ordenar } from '../src/renderer/src/filtros';
import type { Projeto, Versao } from '../src/shared/tipos';

const versao = (pasta: string, estado: string, ...arquivos: [string, string[]][]): Versao => ({
  pasta, estado, caminho: `/${pasta}`, resumo: '', remix: false, marcas: [], capa: null,
  arquivos: arquivos.map(([nome, tags]) => ({ nome, tags, caminho: `/${pasta}/${nome}`, bytes: 1, modificado: 1, id: '', tipo: 'modelo' })),
});
const projeto = (nome: string, grupo: string, ...versoes: Versao[]): Projeto => ({ nome, grupo, versoes, caminho: `/${nome}`, descricao: '', nota: '', link: '', dadosComErro: false });

const estante = projeto('Estante', 'vinil', versao('v2', 'Atual', ['led.stl', ['Presente', 'Decoração']]), versao('v10', '', ['a.stl', ['decoracao']]), versao('v1', 'Original', ['b.stl', []]));
const caveira = projeto('Caveira', 'gamer', versao('', '', ['presente.stl', []]));
const todos = [estante, caveira];
const nomes = (p: Projeto[]): string[] => p.map((x) => x.nome);

test('busca todas as palavras, sem acento, e # só nas tags', () => {
  expect(nomes(buscar(todos, 'VINIL led'))).toEqual(['Estante']);
  expect(nomes(buscar(todos, 'vinil caveira'))).toEqual([]);
  expect(nomes(buscar(todos, 'presente'))).toEqual(['Estante', 'Caveira']);
  expect(nomes(buscar(todos, '#presente'))).toEqual(['Estante']);
  expect(nomes(buscar(todos, ' # '))).toEqual(['Estante', 'Caveira']);
});

test('com tags marcadas, sobram as versões com um arquivo que tem todas', () => {
  const com = (...tags: string[]) => filtrar(todos, { busca: '', pasta: null, tags }).flatMap((p) => p.versoes.map((v) => v.pasta));
  expect(com('decoração')).toEqual(['v2', 'v10']);
  expect(com('decoração', 'presente')).toEqual(['v2']);
  expect(nomes(filtrar(todos, { busca: '', pasta: '/Caveira', tags: [] }))).toEqual(['Caveira']);
});

test('conta projetos por tag e ordena as versões', () => {
  expect(contarTags(todos).map((x) => x.quantos)).toEqual([1, 1]);
  expect(emOrdem(estante.versoes).map((v) => v.pasta)).toEqual(['v1', 'v2', 'v10']);
});

test('ordena por nome, data e tamanho', () => {
  const com = (nome: string, ...medidas: [number, number][]): Projeto => {
    const v = versao('', '', ...medidas.map((_, i): [string, string[]] => [`${i}.stl`, []]));
    v.arquivos.forEach((a, i) => { [a.bytes, a.modificado] = medidas[i]; });
    return projeto(nome, 'g', v);
  };
  const lista = [com('peça 10', [5, 1]), com('peça 2', [1, 9]), com('Aro', [3, 2], [3, 3])];
  expect(nomes(ordenar(lista, 'nome'))).toEqual(['Aro', 'peça 2', 'peça 10']);
  expect(nomes(ordenar(lista, 'data'))).toEqual(['peça 2', 'Aro', 'peça 10']);
  expect(nomes(ordenar(lista, 'tamanho'))).toEqual(['Aro', 'peça 10', 'peça 2']);
});

test('separa por pasta, sem confundir nomes parecidos', () => {
  expect([dentroDe('C:\\lib\\vinil', 'C:\\lib\\vinil\\a'), dentroDe('/lib/vinil', '/lib/vinil-2'), dentroDe('/lib', '/lib'), dentroDe('C:\\', 'C:\\a')]).toEqual([true, false, true, true]);
  const pasta = (caminho: string, nivel: number, nome = caminho.split('/').at(-1)!) => ({ caminho, nome, descricao: '', nivel });
  const arvore = [pasta('/lib', 0), pasta('/lib/vinil', 1, 'Meus discos'), pasta('/lib/vinil/novos', 2), pasta('/lib/casa_nova', 1)];
  const em = (caminho: string): Projeto => ({ ...estante, caminho });
  expect(agrupar([em('/lib/vinil/novos/x'), em('/lib/solto'), em('/lib/vinil/y')], arvore).map((g) => [nomeDaPasta(g.pasta), g.lista.map((p) => p.caminho)])).toEqual([['Lib', ['/lib/solto']], ['Meus discos', ['/lib/vinil/novos/x', '/lib/vinil/y']]]);
  expect(nomeDaPasta(arvore[3])).toBe('Casa nova');
});

test('acha o manual em uma versão anterior', () => {
  const p = projeto('P', 'g', versao('v1', 'Original', ['manual/manual.pdf', []]), versao('v2', '', ['manual-do-usuario-A4.pdf', []], ['manual-do-usuario.pdf', []]), versao('v3', '', ['a.stl', []]));
  expect([p.versoes[2], p.versoes[0]].map((v) => acharManual(p, v)?.manual.caminho)).toEqual(['/v2/manual-do-usuario.pdf', '/v1/manual/manual.pdf']);
  expect(acharManual(estante, estante.versoes[0])).toBeNull();
});

test('muda a ordem da fila de impressão', () => {
  const f = ['a', 'b', 'c'];
  expect([mudarDeLugar(f, 'c', 0), mudarDeLugar(f, 'a', 3), mudarDeLugar(f, 'b', 1), mudarDeLugar(f, 'b', 2), mudarDeLugar(f, 'x', 1), mudarDeLugar([], 'x', 0)].map((x) => x.join(''))).toEqual(['cab', 'bca', 'abc', 'abc', 'axbc', 'x']);
  expect([alternar(f, 'b'), alternar(f, 'd')]).toEqual([['a', 'c'], ['a', 'b', 'c', 'd']]);
});

test('filtra as paletas por marca, linha e busca', () => {
  const p = (id: string, marca: string, linha: string, ...cores: string[]) => ({ id, marca, material: linha.split(' ')[0], linha, cores: cores.map((nome) => ({ nome, sku: `s${nome}`, cor: '#000000', efeito: 'normal' as const, falta: true })) });
  const todas = [p('1', 'Bambu Lab', 'PLA Basic', 'Black', 'Gray'), p('2', 'Bambu Lab', 'PETG', 'Blue'), p('3', 'eSUN', 'PLA', 'Black')];
  const ids = (f: object): string => filtrarPaletas(todas, { ...SEM_FILTROS_DE_PALETAS, ...f }).map((x) => x.id).join('');
  expect([ids({}), ids({ marca: 'bambu lab' }), ids({ linha: '2' }), ids({ busca: 'black' }), ids({ busca: 'bambu black' }), ids({ busca: 'sgray' }), ids({ busca: 'pla', marca: 'eSUN' }), ids({ busca: 'x' }), ids({ material: 'pla' }), ids({ material: 'PLA', marca: 'eSUN' })]).toEqual(['123', '12', '2', '13', '1', '1', '3', '', '13', '3']);
  const silk = { ...todas[2], cores: [{ ...todas[2].cores[0], efeito: 'pedra' as const }] };
  const onde = (busca: string, ...onde: OndeBuscar[]): number => filtrarPaletas([silk], { ...SEM_FILTROS_DE_PALETAS, busca, ...(onde.length && { onde }) }).length;
  expect([onde('pedra'), onde('STONE'), onde('esun piedra'), onde('pedra', 'marca', 'linha', 'cor'), onde('esun', 'cor'), onde('black', 'cor'), onde('silk')]).toEqual([1, 1, 1, 0, 0, 1, 0]);
  // A cor que não foi achada sai da falta, mas continua no lugar.
  expect(filtrarPaletas(todas, { ...SEM_FILTROS_DE_PALETAS, busca: 'gray', falta: true })[0].cores.map((c) => [c.nome, c.falta])).toEqual([['Black', false], ['Gray', true]]);
});
