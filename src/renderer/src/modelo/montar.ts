import { explodir, inteira } from './explodir';
import type { Triangulos } from './ler';
import { Numerador } from './numerador';
import type { Peca, Vetor } from './tipos';

/** Pontos mais próximos que o lado maior dividido por isto viram um só. */
const DIVISOES = 65535;
/** Suaviza a luz entre faces com menos de uns 35 graus e mantém as quinas. */
const COSSENO_DA_QUINA = 0.82;
/** Um guia de montagem não passa disto. Acima, é um modelo com detalhes soltos. */
const CORPOS_MAXIMOS = 300;

/** Sem `separar`, pula a busca por peças soltas, que as capas não usam. */
export function montar(v: Triangulos, separar = true): Peca {
  if (!v.length) throw new Error('O arquivo não tem nenhuma peça.');
  const min: Vetor = [Infinity, Infinity, Infinity], max: Vetor = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i++) { const e = i % 3; if (v[i] < min[e]) min[e] = v[i]; if (v[i] > max[e]) max[e] = v[i]; }
  const medidas = max.map((x, e) => x - min[e]) as Vetor, passo = Math.max(...medidas, 1e-6) / DIVISOES;

  // Junta os cantos iguais e descarta os triângulos que somem.
  const cantos = v.length / 3, ids = new Numerador(cantos), cantosDe = new Uint32Array(cantos), posicoes = new Float32Array(v.length), c = [0, 0, 0];
  let n = 0;
  for (let t = 0; t + 8 < v.length; t += 9) {
    for (let k = 0, i = t; k < 3; k++, i += 3) c[k] = ids.numero(Math.round((v[i] - min[0]) / passo) * 65536 + Math.round((v[i + 1] - min[1]) / passo), Math.round((v[i + 2] - min[2]) / passo));
    if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) continue;
    for (let i = 0; i < 9; i++) posicoes[3 * n + i] = v[t + i] - min[i % 3] - medidas[i % 3] / 2;
    cantosDe.set(c, n);
    n += 3;
  }
  const f = cantosDe.subarray(0, n), pos = posicoes.slice(0, 3 * n), nt = n / 3, normais = new Float32Array(3 * n), fn = new Float32Array(n), ar = new Float32Array(nt);
  for (let t = 0; t < nt; t++) {
    const o = 9 * t, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
    fn[3 * t] = x / l; fn[3 * t + 1] = y / l; fn[3 * t + 2] = z / l; ar[t] = l;
  }
  const ini = new Uint32Array(ids.size + 1);
  for (let i = 0; i < n; i++) ini[f[i] + 1]++;
  for (let i = 1; i < ini.length; i++) ini[i] += ini[i - 1];
  const cheio = ini.slice(), viz = new Uint32Array(n);
  for (let i = 0; i < n; i++) viz[cheio[f[i]]++] = Math.floor(i / 3);
  for (let i = 0; i < n; i++) {
    const t = 3 * Math.floor(i / 3), a = fn[t], b = fn[t + 1], c = fn[t + 2];
    let x = 0, y = 0, z = 0;
    for (let j = ini[f[i]]; j < ini[f[i] + 1]; j++) {
      const u = viz[j], p = fn[3 * u], q = fn[3 * u + 1], r = fn[3 * u + 2];
      if (a * p + b * q + c * r > COSSENO_DA_QUINA) { x += p * ar[u]; y += q * ar[u]; z += r * ar[u]; }
    }
    const l = Math.hypot(x, y, z) || 1;
    normais[3 * i] = x / l; normais[3 * i + 1] = y / l; normais[3 * i + 2] = z / l;
  }
  const { tris, ...explosao } = separar ? explodir(pos, fn, ar, f, ids.size, medidas) : inteira(pos, medidas);
  const peca: Peca = { medidas, vertices: n, posicoes: pos, normais, ...explosao, corpos: [], mesas: [] };
  return tris.length <= CORPOS_MAXIMOS ? juntarCorpos(peca, tris) : peca;
}

/** Põe os triângulos de cada corpo em sequência, para dar para desenhar um de cada vez. */
function juntarCorpos(p: Peca, tris: number[][]): Peca {
  let i = 0, emOrdem = true;
  const corpos = tris.map((lista): [number, number] => {
    const inicio = i;
    for (const t of lista) if (t !== i++) emOrdem = false;
    return [3 * inicio, 3 * lista.length];
  });
  if (emOrdem) return { ...p, corpos };
  const arrumar = (de: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> => {
    const para = new Float32Array(de.length);
    let o = 0;
    for (const lista of tris) for (const t of lista) { for (let k = 0; k < 9; k++) para[o + k] = de[9 * t + k]; o += 9; }
    return para;
  };
  return { ...p, corpos, posicoes: arrumar(p.posicoes), normais: arrumar(p.normais), deslocamentos: arrumar(p.deslocamentos) };
}
