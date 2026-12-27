import type { Idioma } from './idiomas';

export type TipoArquivo = 'modelo' | 'documento' | 'outro';

export interface Arquivo {
  /** Caminho relativo à pasta da versão, com barras normais. */
  nome: string;
  caminho: string;
  bytes: number;
  modificado: number;
  /** Identidade do arquivo no disco: não muda quando ele é renomeado. */
  id: string;
  tipo: TipoArquivo;
  tags: string[];
}

export interface Versao {
  /** Nome da pasta da versão. Vazio quando os arquivos ficam direto na pasta do projeto. */
  pasta: string;
  caminho: string;
  estado: string;
  resumo: string;
  /** Caminho do modelo que vira a capa e abre primeiro. */
  capa: string | null;
  arquivos: Arquivo[];
}

export interface Projeto {
  caminho: string;
  grupo: string;
  nome: string;
  descricao: string;
  nota: string;
  /** Existe um projeto.json, mas ele tem um erro. */
  dadosComErro: boolean;
  versoes: Versao[];
}

export interface MudancaDeTags { por?: string[]; tirar?: string[] }

export interface PastaEscolhida { caminho: string; nome: string; disponivel: boolean }

export type EscolhaDeIdioma = Idioma | 'auto';

export interface Biblioteca {
  pastas: PastaEscolhida[];
  projetos: Projeto[];
}

export interface Preferencias {
  idioma: EscolhaDeIdioma;
  /** Idiomas do computador, em ordem de preferência. */
  idiomasDoSistema: string[];
  versao: string;
}

export type Atualizacao = { estado: 'nenhuma' } | { estado: 'baixando'; porcento: number } | { estado: 'pronta'; versao: string };

/** O que a tela pode pedir ao processo principal. */
export interface Api {
  preferencias(): Promise<Preferencias>;
  mudarIdioma(idioma: EscolhaDeIdioma): Promise<void>;
  listar(): Promise<Biblioteca>;
  /** Abre a janela do sistema para escolher uma ou várias pastas. */
  escolherPastas(titulo: string): Promise<void>;
  /** Tira a pasta da lista. Não mexe nos arquivos dela. */
  removerPasta(caminho: string): Promise<void>;
  mudarTags(caminho: string, mudanca: MudancaDeTags): Promise<void>;
  lerModelo(caminho: string): Promise<Uint8Array<ArrayBuffer>>;
  lerCapa(caminho: string): Promise<Uint8Array<ArrayBuffer> | null>;
  gravarCapa(caminho: string, png: Uint8Array): Promise<void>;
  abrirPasta(caminho: string): Promise<void>;
  abrirDocumento(caminho: string): Promise<void>;
  copiarCaminho(caminho: string): Promise<void>;
  atualizacao(): Promise<Atualizacao>;
  /** Fecha o app, instala a versão baixada e abre de novo. */
  instalarAtualizacao(): Promise<void>;
  aoMudar(avisar: () => void): () => void;
  aoAtualizar(avisar: (a: Atualizacao) => void): () => void;
}
