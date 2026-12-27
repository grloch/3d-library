import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { adicionar, analisarFonte, moverProjeto } from '../src/main/organizar';
import { criar } from './criar';

// Entre dois discos o sistema recusa mudar o arquivo de lugar com este erro.
vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>();
  return { ...fs, rename: (de: string, para: string) => (de.endsWith('.novo') ? fs.rename(de, para) : Promise.reject(Object.assign(new Error('EXDEV'), { code: 'EXDEV' }))) };
});

test('de um disco para outro, copia primeiro e só depois manda o original para a lixeira', async () => {
  const fora = await criar({ 'a.stl': 'a', 'kit/sub/b.stl': 'b' }), raiz = await criar({ 'casa/vaso/v1/v.stl': 'v' }), lixo: string[] = [];
  const lixeira = async (c: string) => { lixo.push(c); await rm(c, { recursive: true }); };
  const fontes = new Map((await Promise.all(['a.stl', 'kit'].map((x, i) => analisarFonte(join(fora, x), String(i))))).map((f) => [f!.id, f!]));
  await adicionar({ itens: ['0', '1'].map((id) => ({ id, nome: '', descricao: '', link: '' })), destino: raiz, novaPasta: '', mover: true }, fontes, lixeira);
  await moverProjeto(join(raiz, 'casa/vaso'), raiz, 'Sala', lixeira);
  expect(await Promise.all(['a/v01-original/a-v01.stl', 'kit/v01-original/sub/b.stl', 'sala/vaso/v1/v.stl'].map((x) => readFile(join(raiz, x), 'utf8')))).toEqual(['a', 'b', 'v']);
  expect(lixo).toEqual([join(fora, 'a.stl'), join(fora, 'kit'), join(raiz, 'casa', 'vaso')]);
  expect(await readdir(fora)).toEqual([]);
});

test('se a lixeira falhar, o original continua lá', async () => {
  const fora = await criar({ 'a.stl': 'a' }), raiz = await criar({}), f = (await analisarFonte(join(fora, 'a.stl'), '0'))!;
  const [r] = await adicionar({ itens: [{ id: '0', nome: '', descricao: '', link: '' }], destino: raiz, novaPasta: '', mover: true }, new Map([['0', f]]), () => Promise.reject(new Error('sem lixeira')));
  expect(r).toHaveProperty('erro');
  expect(await readFile(join(fora, 'a.stl'), 'utf8')).toBe('a');
});
