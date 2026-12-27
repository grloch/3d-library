import { access, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { adicionar, analisarFonte, editarPasta, editarProjeto, type FonteLocal, moverProjeto, novaVersao } from '../src/main/organizar';
import { lerBiblioteca, varrer } from '../src/main/varredura';
import { limparMarcas } from '../src/shared/marcas';
import { nomeDoLink, paraPasta, sugerirNome } from '../src/shared/nomes';
import { criar } from './criar';

const ler = async (...c: string[]) => JSON.parse(await readFile(join(...c), 'utf8'));
const existe = (...c: string[]) => access(join(...c)).then(() => true, () => false);
const lixeira = (c: string) => rm(c, { recursive: true });
async function fontesDe(...caminhos: string[]): Promise<Map<string, FonteLocal>> {
  const achadas = await Promise.all(caminhos.map((c, i) => analisarFonte(c, String(i))));
  return new Map(achadas.filter((f) => f !== null).map((f) => [f.id, f]));
}
const item = (id: string, nome = '') => ({ id, nome, descricao: '', link: '' });

test('sugere nomes a partir do arquivo e do link', () => {
  expect(['Ram_Skull+PS5(2).3mf', 'suporteDeFone-v02.stl', 'AMS_top_mount_along(5).3mf', 'v2.stl'].map(sugerirNome)).toEqual(['Ram Skull PS5', 'Suporte De Fone', 'AMS top mount along', 'v2']);
  expect(['Decoração & Cia.', 'CON', '???', '封闭'].map(paraPasta)).toEqual(['decoracao-cia', 'con-1', 'projeto', 'projeto']);
  expect(['https://makerworld.com/en/models/3129209-ram-skull#profile', 'https://makerworld.com/models/3129209', 'x'].map(nomeDoLink)).toEqual(['Ram skull', '', '']);
});

test('edita sem perder o que não conhece e sem tocar em arquivo com erro', async () => {
  const raiz = await criar({ 'a/projeto.json': '\uFEFF{"nome":"A","extra":[1],"versoes":{"v1":{"estado":"Atual","peso":3}}}', 'a/v1/a.stl': '', 'ruim/projeto.json': '{', 'ruim/r.stl': '' });
  await editarProjeto(join(raiz, 'a'), { descricao: ' Nova ', link: 'https://x.y/1', versao: { pasta: 'v1', resumo: 'Um' } });
  expect(await ler(raiz, 'a/projeto.json')).toEqual({ nome: 'A', extra: [1], descricao: 'Nova', link: 'https://x.y/1', versoes: { v1: { estado: 'Atual', peso: 3, resumo: 'Um' } } });
  await editarProjeto(join(raiz, 'a'), { descricao: '' });
  expect(await ler(raiz, 'a/projeto.json')).not.toHaveProperty('descricao');
  await expect(editarProjeto(join(raiz, 'a'), { link: 'javascript:1' })).rejects.toThrow();
  await expect(editarProjeto(join(raiz, 'ruim'), { nome: 'x' })).rejects.toThrow();
  expect(await readFile(join(raiz, 'ruim/projeto.json'), 'utf8')).toBe('{');
});

test('editar um projeto não muda o jeito como as pastas são entendidas', async () => {
  const raiz = await criar({ 'peca/a.stl': '', 'peca/outra/b.stl': '', 'pacote/files/c.stl': '', 'pacote/images/d.jpg': '' });
  const forma = async () => (await varrer(raiz)).map((p) => [p.caminho, p.versoes.map((v) => [v.pasta, v.arquivos.length])]);
  const antes = await forma();
  for (const p of await varrer(raiz)) await editarProjeto(p.caminho, { descricao: 'x', versao: { pasta: p.versoes[0].pasta, resumo: 'y' } });
  expect(await forma()).toEqual(antes);
  expect((await varrer(raiz)).every((p) => p.descricao === 'x' && p.versoes[0].resumo === 'y')).toBe(true);
});

test('lista as pastas com o nome e a descrição escritos nelas', async () => {
  const raiz = await criar({ 'vinil/vaso/v1/a.stl': '', 'vinil/sub/b/b.stl': '', 'sistema/x.js': '' });
  await editarPasta(join(raiz, 'vinil'), { nome: 'Discos', descricao: 'Tudo de vinil' });
  const { arvore, projetos } = await lerBiblioteca(raiz);
  expect(arvore.slice(1).map((p) => [p.nome, p.descricao, p.nivel])).toEqual([['Discos', 'Tudo de vinil', 1], ['sub', '', 2]]);
  expect(projetos.map((p) => p.nome).sort()).toEqual(['b', 'vaso']);
});

test('só mostra remix e marcas que foram postos na versão', async () => {
  const raiz = await criar({ 'a/projeto.json': '{"link":"https://x.y","versoes":{"v1":{"estado":"Atual"},"v2":{"remix":true,"marcas":["Não funcional",3]}}}', 'a/v1/a.stl': '', 'a/v2/a.stl': '' });
  const ver = async () => (await varrer(raiz))[0].versoes.map((v) => [v.estado, v.remix, v.marcas]);
  expect(await ver()).toEqual([['Atual', false, []], ['', true, ['Não funcional']]]);
  await editarProjeto(join(raiz, 'a'), { versao: { pasta: 'v2', estado: 'Atual', remix: false, marcas: [] } });
  expect(await ver()).toEqual([['Antiga', false, []], ['Atual', false, []]]);
  expect((await ler(raiz, 'a/projeto.json')).versoes.v2).toEqual({ remix: false, estado: 'Atual' });
});

test('limpa a lista de marcas', () => {
  expect(limparMarcas([{ nome: ' Em  teste ', cor: 'azul' }, { nome: 'EM TESTE', cor: 'roxo' }, { nome: 'x', cor: 'rosa' }, null, {}])).toEqual([{ nome: 'Em teste', cor: 'azul' }, { nome: 'x', cor: 'cinza' }]);
  expect(limparMarcas('x')).toBeNull();
});

test('move um projeto sem gravar por cima de outro', async () => {
  const raiz = await criar({ 'a/vaso/a.stl': 'a', 'b/vaso/b.stl': 'b' });
  await expect(moverProjeto(join(raiz, 'a/vaso'), join(raiz, 'b'), '', lixeira)).rejects.toThrow('Já existe');
  await expect(moverProjeto(join(raiz, 'a/vaso'), join(raiz, 'a/vaso'), 'x', lixeira)).rejects.toThrow('dentro');
  expect(await moverProjeto(join(raiz, 'a/vaso'), raiz, 'Casa Nova', lixeira)).toBe(join(raiz, 'casa-nova', 'vaso'));
  expect(await existe(raiz, 'a/vaso')).toBe(false);
  expect(await readFile(join(raiz, 'casa-nova/vaso/a.stl'), 'utf8')).toBe('a');
});

test('adiciona arquivo, pasta e zip, cada um como um projeto', async () => {
  const zip = zipSync({ 'files/peca.stl': strToU8('p'), 'LICENSE.txt': strToU8('l'), '../fora.stl': strToU8('x'), 'virus.exe': strToU8('x') });
  const fora = await criar({ 'Ram_Skull(2).3mf': 'm', 'kit/a.stl': 'a', 'kit/leia.pdf': 'p', 'versoes/v1/a.stl': '1', 'versoes/v2/a.stl': '2', 'Baixado.zip': zip, 'nada.txt': '' }), raiz = await criar({ 'ram-skull/x.stl': 'antigo' });
  expect(await analisarFonte(join(fora, 'nada.txt'), 'n')).toBeNull();
  const fontes = await fontesDe(...['Ram_Skull(2).3mf', 'kit', 'versoes', 'Baixado.zip'].map((x) => join(fora, x)));
  expect([...fontes.values()].map((f) => [f.tipo, f.modelos])).toEqual([['arquivo', 1], ['pasta', 1], ['pasta', 2], ['zip', 1]]);
  const r = await adicionar({ itens: [{ ...item('0'), link: 'https://x.y/1', descricao: 'Oi' }, item('1', 'Meu Kit'), item('2'), item('3'), item('9')], destino: raiz, novaPasta: '', mover: false }, fontes, lixeira);
  expect(r.map((x) => ('caminho' in x ? x.caminho.slice(raiz.length + 1) : 'erro'))).toEqual(['ram-skull-2', 'meu-kit', 'versoes', 'baixado', 'erro']);
  expect(await ler(raiz, 'ram-skull-2/projeto.json')).toEqual({ nome: 'Ram Skull', descricao: 'Oi', link: 'https://x.y/1', versoes: { 'v01-original': { estado: 'Original' } } });
  expect(await readdir(join(raiz, 'ram-skull-2/v01-original'))).toEqual(['ram-skull-2-v01.3mf']);
  expect(await readFile(join(raiz, 'ram-skull/x.stl'), 'utf8')).toBe('antigo');
  expect((await readdir(join(raiz, 'baixado/v01-original'))).sort()).toEqual(['LICENSE.txt', 'files']);
  expect((await varrer(raiz)).find((p) => p.nome === 'Versoes')!.versoes.map((v) => v.pasta)).toEqual(['v1', 'v2']);
  expect(await existe(fora, 'Ram_Skull(2).3mf')).toBe(true);
});

test('ao mover, tira do lugar antigo', async () => {
  const fora = await criar({ 'a.stl': 'a', 'kit/b.stl': 'b' }), raiz = await criar({});
  await adicionar({ itens: [item('0', 'Peça A'), item('1')], destino: raiz, novaPasta: 'Novos', mover: true }, await fontesDe(join(fora, 'a.stl'), join(fora, 'kit')), lixeira);
  expect(await readdir(fora)).toEqual([]);
  expect((await varrer(raiz)).map((p) => [p.nome, p.grupo])).toEqual([['Kit', 'novos'], ['Peça A', 'novos']]);
});

const pedido = (fontes: string[], semVersoes = false) => ({ fontes, nome: '', resumo: '', atual: true, mover: false, remix: false, marcas: [], semVersoes });

test('um arquivo ou uma pasta vira a próxima versão', async () => {
  const fora = await criar({ 'novo.STL': 'n', 'kit/a.stl': 'a', 'kit/b.stl': 'b' }), raiz = await criar({ 'vaso/projeto.json': '{"nome":"Vaso","extra":1,"versoes":{"v01-original":{"estado":"Original"},"v02":{"estado":"Atual","peso":2}}}', 'vaso/v01-original/v.stl': '', 'vaso/v02/v.stl': '' });
  const fontes = await fontesDe(join(fora, 'novo.STL'), join(fora, 'kit')), vaso = join(raiz, 'vaso');
  expect(await novaVersao(vaso, { ...pedido(['0']), nome: 'Base mais alta', resumo: 'Não vira' }, fontes, lixeira)).toBe(join(vaso, 'v03-base-mais-alta'));
  expect(await novaVersao(vaso, { ...pedido(['1']), atual: false }, fontes, lixeira)).toBe(join(vaso, 'v04'));
  await novaVersao(vaso, { ...pedido(['0', '1']), atual: false }, fontes, lixeira);
  expect(await readdir(join(vaso, 'v03-base-mais-alta'))).toEqual(['vaso-v03.stl']);
  expect((await readdir(join(vaso, 'v04'))).sort()).toEqual(['a.stl', 'b.stl']);
  expect((await readdir(join(vaso, 'v05'))).sort()).toEqual(['kit', 'novo.STL']);
  expect(await ler(vaso, 'projeto.json')).toEqual({ nome: 'Vaso', extra: 1, versoes: { 'v01-original': { estado: 'Original' }, v02: { estado: 'Antiga', peso: 2 }, 'v03-base-mais-alta': { estado: 'Atual', resumo: 'Não vira' }, v04: {}, v05: {} } });
  expect((await varrer(raiz)).map((p) => p.versoes.map((v) => v.pasta).sort())).toEqual([['v01-original', 'v02', 'v03-base-mais-alta', 'v04', 'v05']]);
});

test('cria versões em projetos que não tinham pastas de versão', async () => {
  const fora = await criar({ 'n.stl': 'n' }), fontes = await fontesDe(join(fora, 'n.stl'));
  const raiz = await criar({ 'solta/a.stl': '', 'mista/a.stl': '', 'mista/outra/b.stl': '', 'pacote/files/c.stl': '', 'pacote/images/d.jpg': '', 'r.stl': '' });
  for (const nome of ['solta', 'mista', 'pacote', '.']) {
    await novaVersao(join(raiz, nome), pedido(['0'], true), fontes, lixeira);
    await novaVersao(join(raiz, nome), pedido(['0']), fontes, lixeira);
  }
  const forma = (await varrer(raiz)).map((p) => [p.caminho.slice(raiz.length + 1).replaceAll('\\', '/'), p.versoes.map((v) => `${v.pasta}:${v.estado}`).sort()]).sort();
  const tres = [':Original', 'v02:Antiga', 'v03:Atual'];
  expect(forma).toEqual([['', tres], ['mista', tres], ['mista/outra', [':']], ['pacote', tres], ['solta', tres]]);
});

test('uma versão que não dá certo não deixa restos', async () => {
  const raiz = await criar({ 'a/projeto.json': '{', 'a/v1/a.stl': '', 'b/v1/b.stl': '' }), fontes = await fontesDe(join(raiz, 'b'));
  await expect(novaVersao(join(raiz, 'a'), pedido(['0']), fontes, lixeira)).rejects.toThrow();
  await expect(novaVersao(join(raiz, 'b'), pedido(['0']), fontes, lixeira)).rejects.toThrow('dentro');
  expect([await readdir(join(raiz, 'a')), await readdir(join(raiz, 'b'))]).toEqual([['projeto.json', 'v1'], ['v1']]);
});
