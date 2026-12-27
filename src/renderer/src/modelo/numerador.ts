/**
 * Dá um número, a partir de zero, a cada par de inteiros de 32 bits diferente.
 * Faz o papel de um Map, mas em memória contínua: com milhões de pares é várias vezes mais rápido.
 */
export class Numerador {
  size = 0;
  private readonly tabela: Uint32Array;
  private readonly a: Uint32Array;
  private readonly b: Uint32Array;

  constructor(maximo: number) {
    this.a = new Uint32Array(maximo);
    this.b = new Uint32Array(maximo);
    let casas = 16;
    while (casas < maximo * 2) casas *= 2;
    // Zero é casa vazia. As outras guardam o número mais um.
    this.tabela = new Uint32Array(casas);
  }

  numero(x: number, y: number): number {
    const a = x >>> 0, b = y >>> 0, { tabela } = this, mascara = tabela.length - 1;
    let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    for (let i = (h ^ (h >>> 13)) & mascara; ; i = (i + 1) & mascara) {
      const n = tabela[i] - 1;
      if (n < 0) {
        this.a[this.size] = a;
        this.b[this.size] = b;
        tabela[i] = this.size + 1;
        return this.size++;
      }
      if (this.a[n] === a && this.b[n] === b) return n;
    }
  }
}
