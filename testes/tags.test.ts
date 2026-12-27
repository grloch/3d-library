import { createHash } from 'node:crypto';
import { copyFile, readFile, rename, rm, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { Dados } from '../src/main/dados';
import { varrer } from '../src/main/varredura';
import { criar } from './criar';

async function preparar(arquivos: Record<string, string | Uint8Array>, tagsGravadas?: (raiz: string) => unknown) {
  const raiz = await criar(arquivos), onde = await criar(tagsGravadas ? { 'tags.json': JSON.stringify(tagsGravadas(raiz)) } : {});
  let dados = await Dados.abrir(onde);
  const modelos = async () => (await varrer(raiz)).flatMap((p) => p.versoes.flatMap((v) => v.arquivos));
  return {
    em: (nome: string) => join(raiz, nome),
    gravado: () => readFile(join(onde, 'tags.json'), 'utf8'),
    exportar: () => dados.exportar(),
    importar: (texto: string) => dados.importar(texto),
    reabrir: async () => { dados = await Dados.abrir(onde); },
    mudar: async (nome: string, por: string[], tirar: string[] = []) => dados.mudarTags((await modelos()).find((a) => a.nome === nome)!, { por, tirar }),
    /** O mesmo que a tela recebe: as tags de cada arquivo. */
    listar: async () => { const m = await modelos(); await dados.etiquetar(m); return Object.fromEntries(m.map((a) => [a.nome, a.tags])); },
  };
}

test('junta, tira e guarda as tags', async () => {
  const b = await preparar({ 'a.stl': 'a', 'b.stl': 'b' });
  await b.mudar('a.stl', ['Presente', ' presente ', '#Decoração']);
  await b.reabrir();
  expect(await b.listar()).toEqual({ 'a.stl': ['Presente', 'Decoração'], 'b.stl': [] });
  await b.mudar('a.stl', [], ['decoracao']);
  expect(await b.listar()).toEqual({ 'a.stl': ['Presente'], 'b.stl': [] });
  await b.mudar('a.stl', [], ['Presente']);
  expect(await b.listar()).toEqual({ 'a.stl': [], 'b.stl': [] });
});

test('duas mudanças seguidas não se desfazem', async () => {
  const b = await preparar({ 'a.stl': 'a' });
  await Promise.all([b.mudar('a.stl', ['um']), b.mudar('a.stl', ['dois'])]);
  expect((await b.listar())['a.stl'].sort()).toEqual(['dois', 'um']);
});

test('a tag continua quando o arquivo é movido e só depois editado', async () => {
  const b = await preparar({ 'a.stl': 'a' });
  await b.mudar('a.stl', ['x']);
  await rename(b.em('a.stl'), b.em('b.stl'));
  expect(await b.listar()).toEqual({ 'b.stl': ['x'] });
  await b.reabrir();
  await writeFile(b.em('b.stl'), 'editado');
  expect(await b.listar()).toEqual({ 'b.stl': ['x'] });
  await b.reabrir();
  await rename(b.em('b.stl'), b.em('c.stl'));
  expect(await b.listar()).toEqual({ 'c.stl': ['x'] });
});

test('um arquivo novo no lugar do antigo não herda nem apaga as tags dele', async () => {
  const b = await preparar({ 'a.stl': 'a' });
  await b.mudar('a.stl', ['x']);
  await rename(b.em('a.stl'), b.em('b.stl'));
  await writeFile(b.em('a.stl'), 'outra peça');
  expect(await b.listar()).toEqual({ 'a.stl': [], 'b.stl': ['x'] });
  await b.mudar('a.stl', ['y']);
  expect(await b.listar()).toEqual({ 'a.stl': ['y'], 'b.stl': ['x'] });
});

test('dois arquivos que trocam de nome levam as suas tags, mesmo com tamanho e data iguais', async () => {
  const b = await preparar({ 'a.stl': 'conteudo a', 'b.stl': 'conteudo b' });
  for (const nome of ['a.stl', 'b.stl']) await utimes(b.em(nome), 1_700_000_000, 1_700_000_000);
  await b.mudar('a.stl', ['a']);
  await b.mudar('b.stl', ['b']);
  await rename(b.em('a.stl'), b.em('t'));
  await rename(b.em('b.stl'), b.em('a.stl'));
  await rename(b.em('t'), b.em('b.stl'));
  expect(await b.listar()).toEqual({ 'a.stl': ['b'], 'b.stl': ['a'] });
});

test('cópias dividem as tags até uma delas ser editada', async () => {
  const b = await preparar({ 'a.stl': 'a' });
  await b.mudar('a.stl', ['x']);
  await copyFile(b.em('a.stl'), b.em('b.stl'));
  expect(await b.listar()).toEqual({ 'a.stl': ['x'], 'b.stl': ['x'] });
  await writeFile(b.em('b.stl'), 'editado');
  expect(await b.listar()).toEqual({ 'a.stl': ['x'], 'b.stl': ['x'] });
  await b.mudar('b.stl', ['y']);
  expect(await b.listar()).toEqual({ 'a.stl': ['x'], 'b.stl': ['x', 'y'] });
});

test('arquivos que só diferem no meio não dividem tags', async () => {
  const um = new Uint8Array(400_000).fill(1), outro = um.slice().fill(9, 150_000, 250_000);
  const b = await preparar({ 'a.stl': um, 'b.stl': outro });
  await b.mudar('a.stl', ['x']);
  expect(await b.listar()).toEqual({ 'a.stl': ['x'], 'b.stl': [] });
});

test('um arquivo que some por um tempo volta com as tags', async () => {
  const b = await preparar({ 'a.stl': 'a', 'b.stl': 'b' });
  await b.mudar('a.stl', ['x']);
  await rm(b.em('a.stl'));
  expect(await b.listar()).toEqual({ 'b.stl': [] });
  await writeFile(b.em('a.stl'), 'a');
  expect(await b.listar()).toEqual({ 'a.stl': ['x'], 'b.stl': [] });
});

test('lê o formato antigo e não grava de novo sem mudança', async () => {
  const antiga = createHash('sha1').update('1').update('a').digest('hex');
  const b = await preparar({ 'a.stl': 'a' }, (raiz) => ({ [antiga]: { tags: ['x'], caminho: join(raiz, 'a.stl') }, ruim: null }));
  expect(await b.listar()).toEqual({ 'a.stl': ['x'] });
  const gravado = await b.gravado();
  expect(JSON.parse(gravado).formato).toBe(2);
  await b.listar();
  expect(await b.gravado()).toBe(gravado);
});

test('leva as tags para outro computador e junta com as que já existem', async () => {
  const um = await preparar({ 'a.stl': 'a', 'b.stl': 'b' });
  await um.mudar('a.stl', ['x', 'y']);
  await um.mudar('b.stl', ['z']);
  const copia = um.exportar(), outro = await preparar({ 'pasta/novo nome.stl': 'a', 'pasta/c.stl': 'c' });
  expect(copia).not.toContain('a.stl');
  await outro.mudar('novo nome.stl', ['X', 'w']);
  expect(await outro.importar(copia)).toBe(2);
  expect(await outro.importar(`\uFEFF${copia}`)).toBe(2);
  await outro.reabrir();
  expect(await outro.listar()).toEqual({ 'novo nome.stl': ['X', 'w', 'y'], 'c.stl': [] });
});

test('importa uma cópia do formato antigo e recusa o que não é de tags', async () => {
  const b = await preparar({ 'a.stl': 'a' }), antiga = createHash('sha1').update('1').update('a').digest('hex');
  for (const ruim of ['', '{', '[]', '{}', '{"name":"x","scripts":{}}']) expect(await b.importar(ruim)).toBeNull();
  expect(await b.importar(JSON.stringify({ [antiga]: { tags: ['x'], caminho: '/outro/a.stl' } }))).toBe(1);
  expect(await b.listar()).toEqual({ 'a.stl': ['x'] });
});

test('a fila de impressão acompanha um projeto que muda de pasta', async () => {
  const onde = await criar({}), a = join(onde, 'a'), b = join(onde, 'ab');
  const d = await Dados.abrir(onde);
  await d.mudar({ fila: [join(a, 'v1'), b] });
  await d.levarNaFila(a, join(onde, 'novo', 'a'));
  expect((await Dados.abrir(onde)).fila).toEqual([join(onde, 'novo', 'a', 'v1'), b]);
});
