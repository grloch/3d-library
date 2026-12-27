import type { Peca, Vetor } from './tipos';

/** Mais fino que isto, em mm, é letra, rótulo ou resto: fica preso à peça mais próxima. */
const ESPESSURA_MINIMA = 1.2;
/** Frações do lado maior do modelo. */
const TAMANHO_MINIMO = 0.03;
const FOLGA = 0.13;
const ENCOSTADAS = -0.02;
const DESLOCAMENTO_MINIMO = 0.01;
const VOLTAS = 300;

type Explosao = Pick<Peca, 'deslocamentos' | 'raio' | 'raioAberto' | 'meioAberto' | 'pecas'>;

interface Corpo { tris: number[]; area: number; vol: number; min: Vetor; max: Vetor }
interface Parte extends Corpo { finas: number[]; normal: Vetor; chapa: boolean; d: Vetor }
interface Par { a: Parte; b: Parte; u: Vetor; sinal: 1 | -1; falta: number; junto: boolean }

const EIXOS = [0, 1, 2] as const;
const escalar = (a: Vetor, b: Vetor): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Acha as peças soltas do modelo e quanto cada uma anda até nenhuma encostar na outra. */
export function explodir(pos: Float32Array, fn: Float32Array, ar: Float32Array, f: number[], nv: number, medidas: Vetor): Explosao {
  const lado = Math.max(...medidas), raio = Math.hypot(...medidas) / 2, deslocamentos = new Float32Array(pos.length);
  const nada: Explosao = { deslocamentos, raio, raioAberto: raio, meioAberto: [0, 0, 0], pecas: 1 };
  const corpos = acharCorpos(pos, fn, ar, f, nv);
  const fino = (c: Corpo): boolean => 2 * Math.abs(c.vol) < ESPESSURA_MINIMA * c.area || Math.max(...EIXOS.map((e) => c.max[e] - c.min[e])) < TAMANHO_MINIMO * lado;
  const partes = corpos.filter((c) => !fino(c)).map((c): Parte => ({ ...c, finas: [], d: [0, 0, 0], ...faceMaior(c, fn, ar) }));
  if (partes.length < 2) return nada;

  prenderFinos(corpos.filter(fino), partes, pos, f, nv);
  afastar(partes, pos, lado);
  if (partes.every((c) => Math.hypot(...c.d) < DESLOCAMENTO_MINIMO * lado)) return nada;

  const min = EIXOS.map((e) => Math.min(...partes.map((c) => c.min[e] + c.d[e]))), max = EIXOS.map((e) => Math.max(...partes.map((c) => c.max[e] + c.d[e])));
  for (const c of partes) for (const lista of [c.tris, c.finas]) for (const t of lista) for (let i = 0; i < 9; i++) deslocamentos[9 * t + i] = c.d[i % 3];
  return { deslocamentos, raio, raioAberto: Math.hypot(...EIXOS.map((e) => max[e] - min[e])) / 2, meioAberto: EIXOS.map((e) => (min[e] + max[e]) / 2) as Vetor, pecas: partes.length };
}

/** Só liga triângulos por aresta de dois lados: peças encostadas dividem cantos, mas continuam separadas. */
function acharCorpos(pos: Float32Array, fn: Float32Array, ar: Float32Array, f: number[], nv: number): Corpo[] {
  const nt = f.length / 3, pai = new Uint32Array(nt).map((_, i) => i);
  const topo = (i: number): number => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; };
  const arestas = new Map<number, number | [number, number] | null>();
  for (let i = 0; i < f.length; i++) {
    const a = f[i], b = f[i % 3 === 2 ? i - 2 : i + 1], chave = Math.min(a, b) * nv + Math.max(a, b), t = Math.floor(i / 3), x = arestas.get(chave);
    arestas.set(chave, x === undefined ? t : typeof x === 'number' ? [x, t] : null);
  }
  for (const x of arestas.values()) if (Array.isArray(x)) pai[topo(x[0])] = topo(x[1]);

  const corpos = new Map<number, Corpo>();
  for (let t = 0; t < nt; t++) {
    const k = topo(t);
    let c = corpos.get(k);
    if (!c) corpos.set(k, (c = { tris: [], area: 0, vol: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
    const o = 9 * t;
    c.tris.push(t);
    c.area += ar[t] / 2;
    c.vol += (ar[t] * (fn[3 * t] * pos[o] + fn[3 * t + 1] * pos[o + 1] + fn[3 * t + 2] * pos[o + 2])) / 6;
    for (let i = 0; i < 9; i++) { const v = pos[o + i], e = i % 3; if (v < c.min[e]) c.min[e] = v; if (v > c.max[e]) c.max[e] = v; }
  }
  return [...corpos.values()];
}

/** Direção com mais área. Se ela domina, a peça é uma chapa e sai pela própria face. */
function faceMaior(c: Corpo, fn: Float32Array, ar: Float32Array): Pick<Parte, 'normal' | 'chapa'> {
  const somas = new Map<string, { n: Vetor; area: number }>();
  for (const t of c.tris) {
    const n: Vetor = [fn[3 * t], fn[3 * t + 1], fn[3 * t + 2]];
    const sinal = (Math.abs(n[2]) > 0.05 ? n[2] : Math.abs(n[1]) > 0.05 ? n[1] : n[0]) < 0 ? -1 : 1, k = n.map((x) => Math.round(sinal * x * 20)).join();
    let s = somas.get(k);
    if (!s) somas.set(k, (s = { n: [0, 0, 0], area: 0 }));
    s.area += ar[t];
    for (const e of EIXOS) s.n[e] += sinal * n[e] * ar[t];
  }
  const maior = [...somas.values()].reduce((a, b) => (b.area > a.area ? b : a)), l = Math.hypot(...maior.n) || 1;
  return { normal: maior.n.map((x) => x / l) as Vetor, chapa: maior.area > 0.5 * c.area };
}

function prenderFinos(finos: Corpo[], partes: Parte[], pos: Float32Array, f: number[], nv: number): void {
  const dono = new Int32Array(nv).fill(-1);
  partes.forEach((c, i) => { for (const t of c.tris) for (let k = 0; k < 3; k++) dono[f[3 * t + k]] = i; });
  for (const c of finos) {
    let alvo = -1;
    for (const t of c.tris) for (let k = 0; k < 3 && alvo < 0; k++) alvo = dono[f[3 * t + k]];
    if (alvo < 0) {
      const amostra = Array.from({ length: 6 }, (_, i) => 9 * c.tris[Math.floor((i * c.tris.length) / 6)]);
      const longe = partes.map((p) => amostra.reduce((s, o) => s + distancia(pos, o, p.tris), 0));
      alvo = longe.indexOf(Math.min(...longe));
    }
    for (const t of c.tris) partes[alvo].finas.push(t);
  }
}

function afastar(partes: Parte[], pos: Float32Array, lado: number): void {
  const folga = FOLGA * lado, pares: Par[] = [];
  const faixa = (c: Parte, u: Vetor): [number, number] => {
    let a = Infinity, b = -Infinity;
    for (const t of c.tris) for (let i = 9 * t; i < 9 * t + 9; i += 3) { const v = pos[i] * u[0] + pos[i + 1] * u[1] + pos[i + 2] * u[2]; if (v < a) a = v; if (v > b) b = v; }
    return [a, b];
  };
  for (let i = 0; i < partes.length; i++) for (let j = i + 1; j < partes.length; j++) {
    const a = partes[i], b = partes[j], entra = EIXOS.map((e) => Math.min(a.max[e], b.max[e]) - Math.max(a.min[e], b.min[e]));
    const fa = (u: Vetor): Par => {
      const x = faixa(a, u), y = faixa(b, u), sobe = y[0] + y[1] >= x[0] + x[1] - 1e-3;
      return { a, b, u, sinal: sobe ? 1 : -1, falta: folga + (sobe ? x[1] - y[0] : y[1] - x[0]), junto: Math.min(...entra) > ENCOSTADAS * lado };
    };
    pares.push(fa(direcao(a, b, entra)));
  }
  const cruza = (a: Parte, b: Parte): boolean => EIXOS.every((e) => Math.min(a.max[e] + a.d[e], b.max[e] + b.d[e]) > Math.max(a.min[e] + a.d[e], b.min[e] + b.d[e]));
  for (let volta = 0, mexeu = true; mexeu && volta < VOLTAS; volta++) {
    mexeu = false;
    for (const { a, b, u, sinal, falta, junto } of pares) {
      if (!junto && !cruza(a, b)) continue;
      const resta = falta - sinal * (escalar(b.d, u) - escalar(a.d, u));
      if (resta <= 0.01 * folga) continue;
      mexeu = true;
      for (const e of EIXOS) { const m = (sinal * u[e] * resta) / 2; b.d[e] += m; a.d[e] -= m; }
    }
  }
}

/** Chapas paralelas saem pela face. O resto sai pelo eixo em que uma peça menos entra na outra. */
function direcao(a: Parte, b: Parte, entra: number[]): Vetor {
  if (a.chapa && b.chapa && Math.abs(escalar(a.normal, b.normal)) > 0.97) return a.normal;
  const parte = entra.map((v, e) => v / Math.min(a.max[e] - a.min[e], b.max[e] - b.min[e]));
  const eixo = parte.reduce((m, v, k) => (v <= parte[m] + 1e-3 ? k : m), 0), menor = a.area < b.area ? a : b;
  return parte[eixo] > 0.98 && menor.chapa ? menor.normal : (EIXOS.map((k) => (k === eixo ? 1 : 0)) as Vetor);
}

/** Distância ao quadrado do ponto em pos[o] até o triângulo mais próximo da lista. */
function distancia(pos: Float32Array, o: number, tris: number[]): number {
  const px = pos[o], py = pos[o + 1], pz = pos[o + 2], prende = (x: number): number => Math.min(1, Math.max(0, x));
  let menor = Infinity;
  for (const t of tris) {
    const i = 9 * t, ax = pos[i], ay = pos[i + 1], az = pos[i + 2], ux = pos[i + 3] - ax, uy = pos[i + 4] - ay, uz = pos[i + 5] - az, vx = pos[i + 6] - ax, vy = pos[i + 7] - ay, vz = pos[i + 8] - az, wx = px - ax, wy = py - ay, wz = pz - az;
    const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, D = uu * vv - uv * uv;
    const em = (s: number, r: number): void => { const x = wx - s * ux - r * vx, y = wy - s * uy - r * vy, z = wz - s * uz - r * vz; menor = Math.min(menor, x * x + y * y + z * z); };
    const s = D > 0 ? (vv * wu - uv * wv) / D : -1, r = D > 0 ? (uu * wv - uv * wu) / D : -1;
    if (s >= 0 && r >= 0 && s + r <= 1) em(s, r);
    else { em(prende(wu / (uu || 1)), 0); em(0, prende(wv / (vv || 1))); const k = prende((uu - uv + wv - wu) / (uu - 2 * uv + vv || 1)); em(1 - k, k); }
  }
  return menor;
}
