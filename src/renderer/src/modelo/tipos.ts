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
  /** Mesas de impressão, quando o desenho é o das mesas de um 3MF. */
  mesas: Mesa[];
}

/** Uma mesa de impressão com as peças em cima. Os pares são o primeiro vértice e a quantidade. */
export interface Mesa {
  arquivo: string;
  /** Nome dado no fatiador. Quase sempre vazio. */
  nome: string;
  pecas: string[];
  lados: [number, number];
  centro: Vetor;
  raio: number;
  modelo: [number, number];
  chao: [number, number];
  linhas: [number, number];
}

/** `peca` procura as peças soltas, `capa` não, e `mesas` junta as mesas de todos os arquivos. */
export type Modo = 'peca' | 'capa' | 'mesas';
export interface Pedido { id: number; modo: Modo; arquivos: { nome: string; bytes: Uint8Array<ArrayBuffer> }[] }
export type Resposta = { id: number; peca: Peca } | { id: number; erro: string };
