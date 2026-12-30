import type { Paleta, PedidoDeAmostra, ResultadoDaAmostra } from './amostra';
import type { Idioma } from './idiomas';
import type { Marca } from './marcas';

export type TipoArquivo = 'modelo' | 'guia' | 'documento' | 'outro';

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
  /** Modificada a partir de um projeto de outra pessoa. */
  remix: boolean;
  /** Nomes das marcas postas pelo usuário, como "Não funcional". */
  marcas: string[];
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
  /** Página do projeto original. Vazio se não houver. */
  link: string;
  /** Existe um projeto.json, mas ele tem um erro. */
  dadosComErro: boolean;
  versoes: Versao[];
}

export interface EdicaoDeProjeto {
  nome?: string;
  descricao?: string;
  link?: string;
  versao?: { pasta: string; resumo?: string; estado?: string; remix?: boolean; marcas?: string[] };
}
export interface EdicaoDePasta { nome?: string; descricao?: string }

/** Pasta que guarda projetos: a escolhida e as que ficam dentro dela. */
export interface PastaDaBiblioteca {
  caminho: string;
  /** Nome escrito pelo usuário ou, sem ele, o da pasta no disco. */
  nome: string;
  descricao: string;
  /** Zero para a pasta escolhida. */
  nivel: number;
}

/** Arquivo, pasta ou zip que o usuário quer adicionar. O caminho fica só no processo principal. */
export interface Fonte { id: string; nome: string; sugestao: string; tipo: 'arquivo' | 'pasta' | 'zip'; modelos: number; bytes: number; modificado: number }
export interface Adicao {
  itens: { id: string; nome: string; descricao: string; link: string }[];
  destino: string;
  /** Cria esta pasta dentro do destino. Vazio para usar o próprio destino. */
  novaPasta: string;
  mover: boolean;
}
/** Arquivos e pastas que juntos viram a próxima versão de um projeto. */
export interface PedidoDeVersao {
  fontes: string[];
  /** O que mudou, em poucas palavras. Vai para o nome da pasta. */
  nome: string;
  resumo: string;
  /** Marca como Atual. A que era a atual vira Antiga. */
  atual: boolean;
  mover: boolean;
  remix: boolean;
  marcas: string[];
  /** O projeto ainda não tem pastas de versão. */
  semVersoes: boolean;
}
export type ResultadoDaAdicao = { id: string; caminho: string } | { id: string; erro: string };

export interface MudancaDeTags { por?: string[]; tirar?: string[] }

export interface PastaEscolhida { caminho: string; nome: string; disponivel: boolean }

export type EscolhaDeIdioma = Idioma | 'auto';

export const ORDENS = ['nome', 'data', 'tamanho'] as const;
export type Ordem = (typeof ORDENS)[number];
export const ehOrdem = (x: unknown): x is Ordem => ORDENS.includes(x as Ordem);

export type Importacao = { estado: 'cancelada' } | { estado: 'invalida' } | { estado: 'pronta'; arquivos: number };

export interface Biblioteca {
  pastas: PastaEscolhida[];
  /** As pastas com projetos, cada uma logo depois da que a contém. */
  arvore: PastaDaBiblioteca[];
  projetos: Projeto[];
  /** Fila de impressão: caminhos de versões, na ordem. É só uma lista, nada é enviado à impressora. */
  fila: string[];
}

export interface Preferencias {
  idioma: EscolhaDeIdioma;
  ordem: Ordem;
  /** Nulo até o usuário mudar as que vêm com o programa. */
  marcas: Marca[] | null;
  /** Os fabricantes de filamento que o usuário criou. */
  fabricantes: string[];
  /** E os materiais. */
  materiais: string[];
  paletas: Paleta[];
  /** Idiomas do computador, em ordem de preferência. */
  idiomasDoSistema: string[];
  versao: string;
}

export type Atualizacao = { estado: 'nenhuma' } | { estado: 'baixando'; porcento: number } | { estado: 'pronta'; versao: string };

export type Procura = 'nova' | 'ultima' | 'falhou';

/** O que a tela pode pedir ao processo principal. */
export interface Api {
  preferencias(): Promise<Preferencias>;
  mudarIdioma(idioma: EscolhaDeIdioma): Promise<void>;
  mudarOrdem(ordem: Ordem): Promise<void>;
  mudarFabricantes(nomes: string[]): Promise<void>;
  mudarMateriais(nomes: string[]): Promise<void>;
  mudarMarcas(marcas: Marca[]): Promise<void>;
  listar(): Promise<Biblioteca>;
  mudarFila(fila: string[]): Promise<void>;
  /** Abre a janela do sistema para escolher uma ou várias pastas. */
  escolherPastas(titulo: string): Promise<void>;
  /** Tira a pasta da lista. Não mexe nos arquivos dela. */
  removerPasta(caminho: string): Promise<void>;
  mudarTags(caminho: string, mudanca: MudancaDeTags): Promise<void>;
  editarProjeto(caminho: string, edicao: EdicaoDeProjeto): Promise<void>;
  editarPasta(caminho: string, edicao: EdicaoDePasta): Promise<void>;
  /** Devolve o caminho novo do projeto. */
  moverProjeto(caminho: string, destino: string, novaPasta: string): Promise<string>;
  escolherFontes(tipo: 'arquivos' | 'pastas'): Promise<Fonte[]>;
  /** Arquivos soltos na janela. */
  receberFontes(arquivos: File[]): Promise<Fonte[]>;
  /** Modelos e zips que chegaram na pasta Downloads depois deste momento. */
  novosDownloads(desde: number): Promise<Fonte[]>;
  /** Baixa um endereço que aponta direto para um STL, 3MF ou zip. */
  baixarLink(endereco: string): Promise<Fonte>;
  adicionar(adicao: Adicao): Promise<ResultadoDaAdicao[]>;
  /** Devolve o caminho da versão criada. */
  novaVersao(projeto: string, pedido: PedidoDeVersao): Promise<string>;
  /** Pergunta onde salvar. Devolve falso se o usuário desistir. */
  exportarTags(titulo: string): Promise<boolean>;
  /** Junta as tags de um arquivo exportado às que já existem. */
  importarTags(titulo: string): Promise<Importacao>;
  mudarPaletas(paletas: Paleta[]): Promise<void>;
  /** Preenche o molde das amostras de filamento, guarda nos dados do programa e abre no fatiador. Nunca imprime. */
  abrirAmostra(pedidos: PedidoDeAmostra[]): Promise<ResultadoDaAmostra>;
  lerModelo(caminho: string): Promise<Uint8Array<ArrayBuffer>>;
  lerCapa(caminho: string): Promise<Uint8Array<ArrayBuffer> | null>;
  gravarCapa(caminho: string, png: Uint8Array): Promise<void>;
  abrirPasta(caminho: string): Promise<void>;
  /** Abre o modelo no programa padrão do computador, que costuma ser o fatiador. Nunca imprime. */
  abrirModelo(caminho: string): Promise<void>;
  abrirDocumento(caminho: string): Promise<void>;
  /** Texto de um arquivo .md. */
  lerGuia(caminho: string): Promise<string>;
  /** Imagem citada em um guia, com o endereço relativo à pasta dele. */
  lerImagemDoGuia(guia: string, endereco: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; tipo: string }>;
  /** Abre um endereço da internet no navegador. */
  abrirLink(endereco: string): Promise<void>;
  copiarCaminho(caminho: string): Promise<void>;
  atualizacao(): Promise<Atualizacao>;
  procurarAtualizacao(): Promise<Procura>;
  /** Fecha o app, instala a versão baixada e abre de novo. */
  instalarAtualizacao(): Promise<void>;
  aoMudar(avisar: () => void): () => void;
  aoAtualizar(avisar: (a: Atualizacao) => void): () => void;
}
