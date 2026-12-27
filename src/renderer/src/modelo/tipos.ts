export type Vetor = [number, number, number];

/** Modelo pronto para a placa de vídeo, centrado na origem. */
export interface Peca {
  medidas: Vetor;
  vertices: number;
  posicoes: Float32Array<ArrayBuffer>;
  normais: Float32Array<ArrayBuffer>;
  /** Quanto cada vértice anda com as peças totalmente separadas. */
  deslocamentos: Float32Array<ArrayBuffer>;
  raio: number;
  raioAberto: number;
  meioAberto: Vetor;
  /** Peças que se separam. 1 quando não há o que separar. */
  pecas: number;
  /** Primeiro vértice e quantidade de cada corpo solto, na ordem do arquivo. Vazio se houver corpos demais. */
  corpos: [number, number][];
}

export interface Pedido { id: number; nome: string; bytes: Uint8Array<ArrayBuffer>; separar: boolean }
export type Resposta = { id: number; peca: Peca } | { id: number; erro: string };
