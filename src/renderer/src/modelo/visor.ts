import type { Cena } from '../guia/guia';
import type { Peca, Vetor } from './tipos';

export interface Camera { giro: number; altura: number; zoom: number; x: number; y: number }

export const CAMERA_INICIAL: Readonly<Camera> = { giro: -0.62, altura: 0.48, zoom: 1, x: 0, y: 0 };
const FUNDO = [0.894, 0.91, 0.898] as const;
const MARGEM = 0.92;
const COR: Vetor = [0.8, 0.83, 0.815];
/** Peças que chegam na etapa. */
const COR_NOVA: Vetor = [0.36, 0.78, 0.6];
/** Na montagem, espaço em volta e distância de onde a peça vem, em relação ao modelo. */
const FOLGA_DA_MONTAGEM = 1.25;
const CAMINHO = 0.5;
const VERTICES = `attribute vec3 p,n,o;uniform mat3 g;uniform vec4 e,a;uniform vec2 d;uniform vec3 k;varying vec3 v;
void main(){vec3 q=g*(p+o*a.w+k-a.xyz);v=g*n;gl_Position=vec4(q.x*e.x+d.x,q.y*e.y+d.y,-q.z*e.z,1.);}`;
const CORES = `precision mediump float;varying vec3 v;uniform vec3 c;
void main(){vec3 n=normalize(v);if(!gl_FrontFacing)n=-n;
float a=max(0.,dot(n,normalize(vec3(-.35,.75,.6)))),b=max(0.,dot(n,normalize(vec3(.8,-.1,.5)))),r=pow(max(0.,dot(n,normalize(vec3(-.18,.4,.9)))),28.);
gl_FragColor=vec4(c*(.27+.62*a+.17*b)+.07*r,1.);}`;

/** Desenha uma peça em um canvas. */
export class Visor {
  private readonly gl: WebGLRenderingContext;
  private readonly prog: WebGLProgram;
  private readonly memorias: Record<'p' | 'n' | 'o', WebGLBuffer>;
  private peca: Peca | null = null;

  constructor(private readonly tela: HTMLCanvasElement) {
    const gl = tela.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL');
    this.gl = gl;
    this.prog = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, CORES]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, texto);
      gl.compileShader(s);
      gl.attachShader(this.prog, s);
    }
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(...FUNDO, 1);
    const memoria = (nome: string): WebGLBuffer => {
      const b = gl.createBuffer(), l = gl.getAttribLocation(this.prog, nome);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
      return b;
    };
    this.memorias = { p: memoria('p'), n: memoria('n'), o: memoria('o') };
  }

  mostrar(peca: Peca | null): void {
    this.peca = peca;
    if (!peca) return;
    const { gl } = this;
    for (const [b, dados] of [[this.memorias.p, peca.posicoes], [this.memorias.n, peca.normais], [this.memorias.o, peca.deslocamentos]] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
    }
  }

  /** Uma etapa da montagem. `falta` vai de 1, com as peças a caminho, a 0, com tudo no lugar. */
  pintarCena(cena: Cena, falta: number, cam: Camera): void {
    const { peca } = this;
    if (!peca) { this.preparar(cam, 0, 1, 0); return; }
    const raio = peca.raio * FOLGA_DA_MONTAGEM;
    if (cena.modo === 'separado') {
      const t = peca.pecas > 1 ? 1 - falta : 0;
      this.preparar(cam, t, raio + (Math.max(raio, peca.raioAberto) - raio) * t, 0);
      this.corpo([0, peca.vertices]);
      return;
    }
    this.preparar(cam, 0, raio, 0);
    const visiveis = cena.modo === 'corpos' ? cena.corpos.filter((c) => peca.corpos[c.numero - 1]) : [], passo = CAMINHO * Math.max(...peca.medidas) * falta;
    // Números que não existem no modelo não podem deixar a tela vazia.
    if (!visiveis.length) this.corpo([0, peca.vertices]);
    for (const { numero, de } of visiveis) this.corpo(peca.corpos[numero - 1], de ? COR_NOVA : COR, de ? (de.map((x) => x * passo) as Vetor) : undefined);
  }

  /** `separacao` vai de 0 (montado) a 1. `rodape` é a faixa de baixo, em pixels da tela, que fica livre. */
  pintar(cam: Camera, separacao = 0, rodape = 0, dpr?: number): void {
    const { peca } = this, t = peca && peca.pecas > 1 ? separacao : 0;
    this.preparar(cam, t, peca ? peca.raio + (peca.raioAberto - peca.raio) * t : 1, rodape, dpr);
    if (peca) this.corpo([0, peca.vertices]);
  }

  private corpo([inicio, quantos]: [number, number], cor = COR, onde: Vetor = [0, 0, 0]): void {
    const { gl, prog } = this;
    gl.uniform3f(gl.getUniformLocation(prog, 'k'), ...onde);
    gl.uniform3f(gl.getUniformLocation(prog, 'c'), ...cor);
    gl.drawArrays(gl.TRIANGLES, inicio, quantos);
  }

  /** Limpa a tela e aponta a câmera. `t` é quanto as peças estão separadas e `raio`, quanto cabe na tela. */
  private preparar(cam: Camera, t: number, raio: number, rodape: number, dpr = Math.min(2, devicePixelRatio || 1)): void {
    const { gl, prog, peca, tela } = this, w = Math.round(tela.clientWidth * dpr), h = Math.round(tela.clientHeight * dpr), pe = Math.round(rodape * dpr), util = Math.max(1, h - pe);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    gl.viewport(0, pe, w, util);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!peca) return;
    const cg = Math.cos(cam.giro), sg = Math.sin(cam.giro), ca = Math.cos(cam.altura), sa = Math.sin(cam.altura), onde = (n: string): WebGLUniformLocation | null => gl.getUniformLocation(prog, n);
    const escala = ((MARGEM * cam.zoom) / raio) * Math.min(w, util), [mx, my, mz] = peca.meioAberto;
    gl.uniformMatrix3fv(onde('g'), false, [cg, -sg * sa, sg * ca, sg, cg * sa, -cg * ca, 0, ca, sa]);
    gl.uniform4f(onde('a'), mx * t, my * t, mz * t, t);
    gl.uniform4f(onde('e'), escala / w, escala / util, 0.5 / raio, 0);
    gl.uniform2f(onde('d'), cam.x, cam.y);
  }

  fechar(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
