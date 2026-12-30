import { createRequire } from 'node:module';
import earcut from 'earcut';

// O pacote é do formato antigo: um import comum não acha as funções dele no programa pronto.
const { parse } = createRequire(import.meta.url)('opentype.js') as typeof import('opentype.js');

type Ponto = [number, number];
type Contorno = Ponto[];
export interface Malha { pontos: number[]; faces: number[] }
/** Uma fonte aberta. `nome` é o que o Bambu Studio procura quando o texto é editado lá. */
export interface Fonte { nome: string; largura(texto: string): number; falta(texto: string): string[]; malha(texto: string, tamanho: number, fundo: number): Malha }

/** Pontos por curva: mais que isso não aparece com o bico de 0,4 mm. */
const PASSOS = 6;
/** Distância entre duas linhas, em tamanhos de letra. A da fonte é bem maior e não deixa o texto crescer. */
const ENTRE_LINHAS = 1.08;
/** O texto passa um pouco da face, para o corte não deixar uma película. */
const SOBRA = 0.013;

const area = (c: Contorno): number => c.reduce((s, [x, y], i) => { const [a, b] = c[(i + 1) % c.length]; return s + x * b - a * y; }, 0) / 2;
function dentro([x, y]: Ponto, c: Contorno): boolean {
  let sim = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    const [ax, ay] = c[i], [bx, by] = c[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) sim = !sim;
  }
  return sim;
}

/** Tamanho em milímetros por quadrado da letra, como no Bambu Studio. Linhas centradas em zero. */
export function abrirFonte(nome: string, bytes: Uint8Array): Fonte {
  const f = parse(bytes.slice().buffer), em = f.unitsPerEm, subida = f.ascender / em, descida = f.descender / em;
  const largura = (texto: string): number => Math.max(...texto.split('\n').map((l) => f.getAdvanceWidth(l, 1)));

  function contornos(texto: string, tamanho: number): Contorno[] {
    const saida: Contorno[] = [], linhas = texto.split('\n');
    linhas.forEach((l, i) => {
      const base = ((linhas.length - 1) / 2 - i) * ENTRE_LINHAS * tamanho - ((subida + descida) / 2) * tamanho;
      let c: Contorno = [];
      const guardar = (): void => {
        const limpo = c.filter(([x, y], k) => { const [a, b] = c[(k + 1) % c.length]; return Math.hypot(x - a, y - b) > 1e-4; });
        if (limpo.length > 2) saida.push(limpo);
        c = [];
      };
      for (const p of f.getPath(l, -largura(l) * tamanho / 2, 0, tamanho).commands) {
        if (p.type === 'Z') { guardar(); continue; }
        // A fonte desenha com o eixo Y para baixo.
        const fim: Ponto = [p.x, base - p.y];
        if (p.type === 'M') { guardar(); c = [fim]; continue; }
        if (p.type === 'L') { c.push(fim); continue; }
        const [ax, ay] = c.at(-1)!, bx = p.x1, by = base - p.y1;
        for (let k = 1; k <= PASSOS; k++) {
          const t = k / PASSOS, u = 1 - t;
          if (p.type === 'Q') c.push([u * u * ax + 2 * u * t * bx + t * t * fim[0], u * u * ay + 2 * u * t * by + t * t * fim[1]]);
          else c.push([u ** 3 * ax + 3 * u * u * t * bx + 3 * u * t * t * p.x2 + t ** 3 * fim[0], u ** 3 * ay + 3 * u * u * t * by + 3 * u * t * t * (base - p.y2) + t ** 3 * fim[1]]);
        }
      }
      guardar();
    });
    return saida;
  }

  return {
    nome, largura,
    falta: (texto) => [...new Set([...texto].filter((x) => x.trim() && f.charToGlyphIndex(x) === 0))],
    malha(texto, tamanho, fundo) {
      const todos = contornos(texto, tamanho), pontos: number[] = [], faces: number[] = [];
      // Os furos giram ao contrário da parte cheia. Em "#", as partes cheias se cruzam, e o fatiador as junta.
      const areas = todos.map(area), cheio = Math.sign(areas.reduce((x, y) => (Math.abs(y) > Math.abs(x) ? y : x), 0));
      const donos = todos.map((c, i) => (Math.sign(areas[i]) === cheio ? -1 : todos.reduce((melhor, d, j) => (Math.sign(areas[j]) === cheio && dentro(c[0], d) && (melhor < 0 || Math.abs(areas[j]) < Math.abs(areas[melhor])) ? j : melhor), -1)));
      todos.forEach((c, i) => {
        if (Math.sign(areas[i]) !== cheio) return;
        const aneis = [c, ...todos.filter((_, j) => donos[j] === i)].map((a, k) => (area(a) > 0 === (k === 0) ? a : [...a].reverse()));
        const planos = aneis.flat(), inicio = pontos.length / 3, n = planos.length, cortes: number[] = [];
        for (let k = 0, soma = 0; k < aneis.length - 1; k++) cortes.push((soma += aneis[k].length));
        for (const z of [-fundo, SOBRA]) for (const [x, y] of planos) pontos.push(x, y, z);
        const t = earcut(planos.flat(), cortes);
        for (let k = 0; k < t.length; k += 3) {
          const [p, q, r] = [t[k], t[k + 1], t[k + 2]].map((x) => x + inicio), giro = area([planos[t[k]], planos[t[k + 1]], planos[t[k + 2]]]) > 0;
          const [b, d] = giro ? [q, r] : [r, q];
          faces.push(p + n, b + n, d + n, p, d, b);
        }
        let o = inicio;
        for (const a of aneis) {
          for (let k = 0; k < a.length; k++) { const p = o + k, q = o + ((k + 1) % a.length); faces.push(p, q, q + n, p, q + n, p + n); }
          o += a.length;
        }
      });
      return { pontos, faces };
    },
  };
}
