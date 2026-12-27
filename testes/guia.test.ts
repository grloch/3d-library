import { expect, test } from 'vitest';
import { ultimaVersao } from '../src/renderer/src/filtros';
import { cenaDaEtapa, guiaDe, lerCena, lerGuia } from '../src/renderer/src/guia/guia';
import { lerMarkdown, lerTrechos } from '../src/renderer/src/guia/markdown';
import type { Arquivo, Versao } from '../src/shared/tipos';

const GUIA = `# Montagem\r
\r
Texto em\r
duas linhas.\r
\r
> **Cuidado** com o fio.\r
\r
### Peças\r
\r
- [ ] **Corpo**: cabo\r
- [x] Tampa\r
\r
### 1. Encaixe a tampa\r
\r
<!-- 3d: 1 2:+z -->\r
![Tampa](montagem/a.jpg)\r
\r
- Um\r
- Dois,\r
  com continuação\r
\r
### 2) Confira\r
\r
## Cuidados\r
\r
- Fim\r
`;

test('lê os blocos de um guia', () => {
  expect(lerMarkdown(GUIA).slice(0, 5)).toEqual([
    { tipo: 'titulo', nivel: 1, texto: 'Montagem' },
    { tipo: 'paragrafo', texto: 'Texto em duas linhas.' },
    { tipo: 'citacao', texto: '**Cuidado** com o fio.' },
    { tipo: 'titulo', nivel: 3, texto: 'Peças' },
    { tipo: 'lista', ordenada: false, itens: [{ texto: '**Corpo**: cabo', marcado: false }, { texto: 'Tampa', marcado: true }] },
  ]);
  expect(lerMarkdown('```\n# a\n\n- b\n```\n<!-- um\ndois -->\n---')).toEqual([{ tipo: 'codigo', texto: '# a\n\n- b' }, { tipo: 'comentario', texto: 'um\ndois' }, { tipo: 'linha' }]);
});

test('lê negrito, link e o que parece marcação mas não é', () => {
  expect(lerTrechos('**4 parafusos M3 x 10**: [Comprar](https://a.b/c%20d)')).toEqual([
    { tipo: 'negrito', dentro: [{ tipo: 'texto', texto: '4 parafusos M3 x 10' }] },
    { tipo: 'texto', texto: ': ' },
    { tipo: 'link', dentro: [{ tipo: 'texto', texto: 'Comprar' }], endereco: 'https://a.b/c%20d' },
  ]);
  expect(lerTrechos('60 * 20 * 5 e 1_base \\*x\\*')).toEqual([{ tipo: 'texto', texto: '60 * 20 * 5 e 1_base *x*' }]);
});

test('separa as etapas e a cena de cada uma', () => {
  const { partes, etapas } = lerGuia(GUIA), cena = { modo: 'corpos', corpos: [{ numero: 1, de: null }, { numero: 2, de: [0, 0, 1] }] };
  expect(etapas.map((e) => [e.titulo, e.blocos.length])).toEqual([['Encaixe a tampa', 2], ['Confira', 0]]);
  expect(partes.map((p) => (p.tipo === 'etapa' ? p.indice : p.bloco.tipo))).toEqual(['titulo', 'paragrafo', 'citacao', 'titulo', 'lista', 0, 1, 'titulo', 'lista']);
  expect([-1, 0, 1].map((i) => cenaDaEtapa(etapas, i))).toEqual([{ modo: 'separado' }, cena, cena]);
  expect(cenaDaEtapa(lerGuia('### 1. Só texto').etapas, 0)).toBeNull();
});

test('recusa uma cena mal escrita', () => {
  expect(lerCena('3d: tudo')).toEqual({ modo: 'tudo' });
  expect(lerCena('3D: 3:-y')).toEqual({ modo: 'corpos', corpos: [{ numero: 3, de: [-0, -1, -0].map((x) => x || 0) }] });
  for (const x of ['peças: 1 corpo', '3d:', '3d: 1 corpo', '3d: 1:z']) expect(lerCena(x)).toBeNull();
});

test('acha o guia e a última versão', () => {
  const arquivo = (nome: string): Arquivo => ({ nome, caminho: nome, bytes: 1, modificado: 1, id: '', tipo: 'guia', tags: [] });
  expect(guiaDe(['LEIA.md', 'desmontagem.md', 'docs/Montagem.md'].map(arquivo))?.nome).toBe('docs/Montagem.md');
  const versao = (pasta: string, estado = ''): Versao => ({ pasta, estado, caminho: pasta, resumo: '', remix: false, marcas: [], capa: null, arquivos: [] });
  expect(ultimaVersao(['v10-nova', 'v2', 'extras', 'v01-original'].map((x) => versao(x)))?.pasta).toBe('v10-nova');
  expect(ultimaVersao([versao('b'), versao('a'), versao('z', 'Original')])?.pasta).toBe('b');
  expect(ultimaVersao([])).toBeUndefined();
});
