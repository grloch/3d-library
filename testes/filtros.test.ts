import { expect, test } from 'vitest';
import { buscar, contarTags, emOrdem, filtrar } from '../src/renderer/src/filtros';
import type { Projeto, Versao } from '../src/shared/tipos';

const versao = (pasta: string, estado: string, ...arquivos: [string, string[]][]): Versao => ({
  pasta, estado, caminho: `/${pasta}`, resumo: '', capa: null,
  arquivos: arquivos.map(([nome, tags]) => ({ nome, tags, caminho: `/${pasta}/${nome}`, bytes: 1, modificado: 1, id: '', tipo: 'modelo' })),
});
const projeto = (nome: string, grupo: string, ...versoes: Versao[]): Projeto => ({ nome, grupo, versoes, caminho: `/${nome}`, descricao: '', nota: '', dadosComErro: false });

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
  const com = (...tags: string[]) => filtrar(todos, { busca: '', grupo: null, tags }).flatMap((p) => p.versoes.map((v) => v.pasta));
  expect(com('decoração')).toEqual(['v2', 'v10']);
  expect(com('decoração', 'presente')).toEqual(['v2']);
  expect(nomes(filtrar(todos, { busca: '', grupo: 'gamer', tags: [] }))).toEqual(['Caveira']);
});

test('conta projetos por tag e ordena as versões', () => {
  expect(contarTags(todos).map((x) => x.quantos)).toEqual([1, 1]);
  expect(emOrdem(estante.versoes).map((v) => v.pasta)).toEqual(['v1', 'v2', 'v10']);
});
