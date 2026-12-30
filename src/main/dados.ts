import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { limparFabricantes, limparMateriais, limparPaletas, type Paleta } from '../shared/amostra';
import { ehIdioma } from '../shared/idiomas';
import { limparMarcas, type Marca } from '../shared/marcas';
import { chaveDeTexto, limparTags } from '../shared/tags';
import { type Arquivo, ehOrdem, type EscolhaDeIdioma, type MudancaDeTags, type Ordem } from '../shared/tipos';
import { contem } from './pastas';
import { emLotes } from './varredura';

/** Trecho do começo e do fim do arquivo que entra na impressão rápida. */
const TRECHO = 64 * 1024;

interface Configuracao { pastas: string[]; idioma: EscolhaDeIdioma; ordem: Ordem; marcas: Marca[] | null; fila: string[]; paletas: Paleta[]; fabricantes: string[]; materiais: string[] }
type Lugar = Pick<Arquivo, 'caminho' | 'bytes' | 'modificado' | 'id'>;

/** Tags de um conteúdo e os lugares onde ele foi visto. Cópias idênticas dividem a mesma etiqueta. */
interface Etiqueta {
  tags: string[];
  /** Impressão do tamanho e das pontas: descarta quase tudo sem ler o arquivo inteiro. */
  rapida: string;
  /** Tamanho e impressão do arquivo inteiro. Nulos no que foi gravado pelo formato antigo, até o arquivo ser visto. */
  bytes: number | null;
  completa: string | null;
  lugares: Lugar[];
}

async function lerJson(arquivo: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(arquivo, 'utf8'));
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return null;
    // Guarda o arquivo estragado em vez de gravar por cima dele.
    if (erro instanceof SyntaxError) { await rename(arquivo, `${arquivo}.estragado-${Date.now()}`); return null; }
    throw erro;
  }
}

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const textos = (x: unknown): string[] => (Array.isArray(x) ? x.filter((t) => typeof t === 'string') : []);

/** Aceita o formato atual e o antigo, que era { impressão rápida: { tags, caminho } }. */
function lerEtiquetas(lido: unknown): Etiqueta[] {
  if (!ehObjeto(lido)) return [];
  if (!Array.isArray(lido.etiquetas)) {
    return Object.entries(lido).flatMap(([rapida, e]) => (ehObjeto(e) && typeof e.caminho === 'string'
      ? [{ tags: textos(e.tags), rapida, bytes: null, completa: null, lugares: [{ caminho: e.caminho, bytes: -1, modificado: -1, id: '' }] }] : []));
  }
  return lido.etiquetas.flatMap((e: unknown) => (ehObjeto(e) && typeof e.rapida === 'string' ? [{
    tags: textos(e.tags),
    rapida: e.rapida,
    bytes: typeof e.bytes === 'number' ? e.bytes : null,
    completa: typeof e.completa === 'string' ? e.completa : null,
    lugares: Array.isArray(e.lugares) ? e.lugares.filter((l): l is Lugar => ehObjeto(l) && typeof l.caminho === 'string') : [],
  }] : []));
}

const lugarDe = ({ caminho, bytes, modificado, id }: Lugar): Lugar => ({ caminho, bytes, modificado, id });
const tirarLugar = (e: Etiqueta, caminho: string): void => { e.lugares = e.lugares.filter((l) => l.caminho !== caminho); };
const porLugar = (e: Etiqueta, a: Lugar): void => { tirarLugar(e, a.caminho); e.lugares.push(lugarDe(a)); };

/** Configuração e tags do usuário, guardadas na pasta de dados do programa e nunca nas pastas dele. */
export class Dados {
  private config: Configuracao = { pastas: [], idioma: 'auto', ordem: 'nome', marcas: null, fila: [], paletas: [], fabricantes: [], materiais: [] };
  private etiquetas: Etiqueta[] = [];
  private readonly impressoes = new Map<string, string>();
  private gravacoes: Promise<void> = Promise.resolve();
  private trava: Promise<unknown> = Promise.resolve();

  private constructor(private readonly onde: string) {}

  static async abrir(onde: string): Promise<Dados> {
    const d = new Dados(onde);
    const c = (await lerJson(join(onde, 'config.json'))) as Partial<Configuracao> | null;
    if (Array.isArray(c?.pastas)) d.config.pastas = c.pastas.filter((p) => typeof p === 'string');
    if (ehIdioma(c?.idioma)) d.config.idioma = c.idioma;
    if (ehOrdem(c?.ordem)) d.config.ordem = c.ordem;
    d.config.fila = textos(c?.fila);
    d.config.paletas = limparPaletas(c?.paletas);
    d.config.fabricantes = limparFabricantes(c?.fabricantes);
    d.config.materiais = limparMateriais(c?.materiais);
    d.config.marcas = limparMarcas(c?.marcas);
    d.etiquetas = lerEtiquetas(await lerJson(join(onde, 'tags.json')));
    return d;
  }

  get pastas(): readonly string[] { return this.config.pastas; }
  get idioma(): EscolhaDeIdioma { return this.config.idioma; }
  get ordem(): Ordem { return this.config.ordem; }
  get fila(): string[] { return [...this.config.fila]; }
  get paletas(): Paleta[] { return this.config.paletas; }
  get fabricantes(): string[] { return this.config.fabricantes; }
  get materiais(): string[] { return this.config.materiais; }
  get marcas(): Marca[] | null { return this.config.marcas; }

  mudar(parte: Partial<Configuracao>): Promise<void> {
    this.config = { ...this.config, ...parte };
    return this.gravar('config.json', this.config);
  }

  /** Um projeto que mudou de pasta continua na fila. */
  async levarNaFila(de: string, para: string): Promise<void> {
    const fila = this.config.fila.map((x) => (contem(de, x) ? join(para, relative(de, x)) : x));
    if (fila.some((x, i) => x !== this.config.fila[i])) await this.mudar({ fila });
  }

  /** Preenche as tags de todos os modelos da biblioteca e anota os que mudaram de lugar ou de conteúdo. */
  etiquetar(arquivos: readonly Arquivo[]): Promise<void> {
    return this.umPorVez(async () => {
      if (!this.etiquetas.length) return;
      const antes = JSON.stringify(this.etiquetas);
      await this.conciliar(arquivos);
      // Se não der para gravar agora, a próxima leitura refaz a conciliação.
      if (JSON.stringify(this.etiquetas) !== antes) await this.gravarEtiquetas().catch((erro) => console.error('Tags:', erro));
    });
  }

  /** Põe e tira tags sem depender da lista que está na tela, que pode estar atrasada. */
  mudarTags(a: Lugar, { por = [], tirar = [] }: MudancaDeTags): Promise<void> {
    return this.umPorVez(async () => {
      let e = await this.porConteudo(a);
      const anterior = this.etiquetas.find((x) => x !== e && x.lugares.some((l) => l.caminho === a.caminho));
      if (!e) this.etiquetas.push((e = await this.nova(a, anterior?.tags ?? [])));
      if (anterior) tirarLugar(anterior, a.caminho);
      porLugar(e, a);
      const fora = new Set(tirar.map(chaveDeTexto));
      e.tags = limparTags([...e.tags.filter((x) => !fora.has(chaveDeTexto(x))), ...por]);
      if (!e.tags.length) this.etiquetas = this.etiquetas.filter((x) => x !== e);
      await this.gravarEtiquetas();
    });
  }

  /** Texto para guardar ou levar a outro computador. Vai sem os caminhos: lá, o conteúdo basta para achar os arquivos. */
  exportar(): string {
    return `${JSON.stringify({ formato: 2, etiquetas: this.etiquetas.map((e) => ({ ...e, lugares: [] })) }, null, 2)}\n`;
  }

  /** Junta as tags às que já existem. Devolve de quantos arquivos eram, ou nulo se o texto não for de tags. */
  importar(texto: string): Promise<number | null> {
    return this.umPorVez(async () => {
      let lido: unknown;
      try { lido = JSON.parse(texto.replace(/^\uFEFF/, '')); } catch { return null; }
      const novas = lerEtiquetas(lido).map((e) => ({ ...e, tags: limparTags(e.tags), lugares: [] })).filter((e) => e.tags.length);
      if (!novas.length && !(ehObjeto(lido) && Array.isArray(lido.etiquetas))) return null;
      for (const n of novas) {
        const e = this.etiquetas.find((x) => x.rapida === n.rapida && (x.completa === n.completa || x.completa === null || n.completa === null));
        if (!e) { this.etiquetas.push(n); continue; }
        e.tags = limparTags([...e.tags, ...n.tags]);
        e.completa ??= n.completa;
        e.bytes ??= n.bytes;
      }
      await this.gravarEtiquetas();
      return novas.length;
    });
  }

  private async conciliar(arquivos: readonly Arquivo[]): Promise<void> {
    const conhecidas = new Map(this.etiquetas.flatMap((e) => e.lugares.map((l) => [l.caminho, { e, l }] as const)));
    const achadas = new Map<Arquivo, Etiqueta>(), diferentes: { a: Arquivo; e: Etiqueta }[] = [];

    const procurar = async (a: Arquivo): Promise<void> => {
      const c = conhecidas.get(a.caminho);
      if (c && c.l.bytes === a.bytes && c.l.modificado === a.modificado && c.l.id === a.id) { achadas.set(a, c.e); return; }
      try {
        const e = await this.porConteudo(a);
        if (e) achadas.set(a, e);
        else if (c) diferentes.push({ a, e: c.e });
      } catch {
        // Arquivo preso por outro programa: mostra o que se sabia e tenta de novo na próxima leitura.
        if (c) a.tags = [...c.e.tags];
      }
    };
    // Os lugares conhecidos vêm antes para completar primeiro as etiquetas do formato antigo.
    await emLotes(arquivos.filter((a) => conhecidas.has(a.caminho)), procurar);
    await emLotes(arquivos.filter((a) => !conhecidas.has(a.caminho)), procurar);

    // O conteúdo apareceu em um lugar novo: o que estiver agora no lugar antigo é outro arquivo.
    const movidas = new Set([...achadas].filter(([a, e]) => conhecidas.get(a.caminho)?.e !== e).map(([, e]) => e));
    const presentes = new Set(arquivos.map((a) => a.caminho));
    for (const e of movidas) e.lugares = e.lugares.filter((l) => presentes.has(l.caminho));
    for (const [a, e] of achadas) {
      const antiga = conhecidas.get(a.caminho)?.e;
      if (antiga && antiga !== e) tirarLugar(antiga, a.caminho);
      porLugar(e, a);
      a.tags = [...e.tags];
    }
    for (const { a, e } of diferentes) {
      if (movidas.has(e)) { tirarLugar(e, a.caminho); continue; }
      // Regravado no mesmo lugar: as tags continuam. Se há cópias, elas ficam com o conteúdo antigo.
      a.tags = [...e.tags];
      const nova = await this.nova(a, e.tags).catch(() => null);
      if (!nova) continue;
      if (e.lugares.some((l) => l.caminho !== a.caminho)) { tirarLugar(e, a.caminho); this.etiquetas.push(nova); }
      else Object.assign(e, nova);
    }
    // Mantém a ordem estável, para só gravar quando algo mudou de verdade.
    for (const e of this.etiquetas) e.lugares.sort((x, y) => (x.caminho < y.caminho ? -1 : 1));
  }

  private async nova(a: Lugar, tags: readonly string[]): Promise<Etiqueta> {
    return { tags: [...tags], rapida: await this.impressao(a, false), bytes: a.bytes, completa: await this.impressao(a, true), lugares: [lugarDe(a)] };
  }

  /** Reconhece o arquivo pelo conteúdo, para a tag acompanhar quando ele muda de nome ou de pasta. */
  private async porConteudo(a: Lugar): Promise<Etiqueta | undefined> {
    const possiveis = this.etiquetas.filter((e) => e.bytes === null || e.bytes === a.bytes);
    if (!possiveis.length) return undefined;
    const rapida = await this.impressao(a, false);
    for (const e of possiveis.filter((x) => x.rapida === rapida)) {
      const completa = await this.impressao(a, true);
      if (e.completa === null) { e.completa = completa; e.bytes = a.bytes; }
      if (e.completa === completa) return e;
    }
    return undefined;
  }

  private async impressao(a: Lugar, inteira: boolean): Promise<string> {
    const chave = `${inteira}|${a.caminho}|${a.bytes}|${a.modificado}|${a.id}`, pronta = this.impressoes.get(chave);
    if (pronta) return pronta;
    const soma = createHash('sha1');
    if (inteira) for await (const parte of createReadStream(a.caminho)) soma.update(parte as Buffer);
    else {
      soma.update(String(a.bytes));
      const arquivo = await open(a.caminho, 'r');
      try {
        for (const inicio of a.bytes > TRECHO ? [0, a.bytes - TRECHO] : [0]) {
          const { bytesRead, buffer } = await arquivo.read(Buffer.alloc(TRECHO), 0, TRECHO, inicio);
          soma.update(buffer.subarray(0, bytesRead));
        }
      } finally {
        await arquivo.close();
      }
    }
    const nova = soma.digest('hex');
    this.impressoes.set(chave, nova);
    return nova;
  }

  /** Ler e mudar as tags ao mesmo tempo poderia desfazer uma das mudanças. */
  private umPorVez<T>(fazer: () => Promise<T>): Promise<T> {
    const vez = this.trava.then(fazer);
    this.trava = vez.catch(() => undefined);
    return vez;
  }

  private gravarEtiquetas(): Promise<void> { return this.gravar('tags.json', { formato: 2, etiquetas: this.etiquetas }); }

  /** Uma gravação por vez, sempre em um arquivo novo que troca de lugar com o antigo. */
  private gravar(nome: string, dados: unknown): Promise<void> {
    const destino = join(this.onde, nome), texto = `${JSON.stringify(dados, null, 2)}\n`;
    const vez = this.gravacoes.then(async () => {
      await mkdir(dirname(destino), { recursive: true });
      await writeFile(`${destino}.novo`, texto);
      await rename(`${destino}.novo`, destino);
    });
    this.gravacoes = vez.catch(() => undefined);
    return vez;
  }
}
