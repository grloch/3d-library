import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { juntarPastas } from '../src/main/pastas';
import { varrer } from '../src/main/varredura';
import { resolverIdioma } from '../src/shared/idiomas';
import { limparTags } from '../src/shared/tags';
import { criar } from './criar';

test('entende organizações diferentes', async () => {
  const raiz = await criar({
    'solto.stl': '', 'vinil/estante/projeto.json': '{"nome":"Estante","versoes":{"v01":{"estado":"Atual"}}}', 'vinil/estante/v01/a.stl': '', 'vinil/estante/v01/fonte/b.py': '',
    'gamer/caveira/v1/x.3mf': '', 'gamer/caveira/v2-novo/x.stl': '', 'baixados/Vaso/files/vaso.stl': '', 'baixados/Vaso/images/foto.jpg': '',
    'v8 motor/motor.stl': '', 'temp/lixo.stl': '', '.git/y.stl': '', 'fotos/z.jpg': '', 'ruim/projeto.json': '{', 'ruim/r.stl': '',
  });
  const achados = await varrer(raiz), por = (nome: string) => achados.find((p) => p.nome === nome)!;
  expect(achados.map((p) => p.nome).slice(1).sort()).toEqual(['Estante', 'Vaso', 'caveira', 'ruim', 'v8 motor']);
  expect(por('Estante')).toMatchObject({ grupo: 'vinil', versoes: [{ pasta: 'v01', estado: 'Atual' }] });
  expect(por('Estante').versoes[0].arquivos.map((a) => a.nome)).toEqual(['a.stl', 'fonte/b.py']);
  expect(por('caveira').versoes.map((v) => v.pasta)).toEqual(['v1', 'v2-novo']);
  expect(por('Vaso').versoes[0].arquivos.map((a) => [a.nome, a.tipo])).toEqual([['files/vaso.stl', 'modelo'], ['images/foto.jpg', 'documento']]);
  expect(por('ruim').dadosComErro).toBe(true);
});

test('aceita uma pasta de extras junto das versões', async () => {
  const raiz = await criar({ 'suporte/v1/a.stl': '', 'suporte/v2/a.stl': '', 'suporte/extras/b.stl': '', 'mistura/v1/a.stl': '', 'mistura/vaso/a.stl': '', 'mistura/mesa/a.stl': '' });
  const achados = await varrer(raiz);
  expect(achados.map((p) => p.nome).sort()).toEqual(['mesa', 'suporte', 'v1', 'vaso']);
  expect(achados.find((p) => p.nome === 'suporte')!.versoes.map((v) => v.pasta)).toEqual(['extras', 'v1', 'v2']);
});

test('não repete pastas que estão dentro de outras', () => {
  const [a, ab, b, c] = ['/a', '/ab', '/a/b', '/a/c'].map((p) => resolve(p));
  expect(juntarPastas([a], [b, a, ab])).toEqual([a, ab]);
  expect(juntarPastas([b, c], [a])).toEqual([a]);
});

test('escolhe o idioma do computador', () => {
  expect(resolverIdioma('auto', ['pt-BR', 'en-US'])).toEqual({ idioma: 'pt', regiao: 'pt-BR' });
  expect(resolverIdioma('auto', ['fr-FR', 'es-MX'])).toEqual({ idioma: 'es', regiao: 'es-MX' });
  expect(resolverIdioma('auto', ['ja-JP'])).toEqual({ idioma: 'en', regiao: 'en' });
  expect(resolverIdioma('es', ['pt-BR'])).toEqual({ idioma: 'es', regiao: 'es' });
});

test('limpa as tags', () => expect(limparTags(['  a  b ', '#a b', '', ',', 'Ç'])).toEqual(['a b', 'Ç']));
