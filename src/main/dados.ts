import { createHash } from 'node:crypto';
import { mkdir, open, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ehIdioma } from '../shared/idiomas';
import { limparTags } from '../shared/tags';
import type { Arquivo, EscolhaDeIdioma } from '../shared/tipos';

/** Trecho do começo e do fim do arquivo que entra na impressão digital. */
const TRECHO = 64 * 1024;

interface Configuracao { pastas: string[]; idioma: EscolhaDeIdioma }
/** Tags por impressão digital. O caminho serve para achar de novo um arquivo que foi regravado. */
type Etiquetas = Record<string, { tags: string[]; caminho: string }>;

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

/** Configuração e tags do usuário, guardadas na pasta de dados do programa e nunca nas pastas dele. */
export class Dados {
  private config: Configuracao = { pastas: [], idioma: 'auto' };
  private etiquetas: Etiquetas = {};
  private readonly impressoes = new Map<string, string>();
  private fila: Promise<void> = Promise.resolve();

  private constructor(private readonly onde: string) {}

  static async abrir(onde: string): Promise<Dados> {
    const d = new Dados(onde);
    const c = (await lerJson(join(onde, 'config.json'))) as Partial<Configuracao> | null, t = (await lerJson(join(onde, 'tags.json'))) as Etiquetas | null;
    if (Array.isArray(c?.pastas)) d.config.pastas = c.pastas.filter((p) => typeof p === 'string');
    if (ehIdioma(c?.idioma)) d.config.idioma = c.idioma;
    if (t && typeof t === 'object') d.etiquetas = t;
    return d;
  }

  get pastas(): readonly string[] { return this.config.pastas; }
  get idioma(): EscolhaDeIdioma { return this.config.idioma; }

  mudar(parte: Partial<Configuracao>): Promise<void> {
    this.config = { ...this.config, ...parte };
    return this.gravar('config.json', this.config);
  }

  /** Reconhece o arquivo pelo conteúdo, para a tag acompanhar quando ele muda de nome ou de pasta. */
  private async impressao(a: Pick<Arquivo, 'caminho' | 'bytes' | 'modificado'>): Promise<string> {
    const chave = `${a.caminho}|${a.bytes}|${a.modificado}`, pronta = this.impressoes.get(chave);
    if (pronta) return pronta;
    const arquivo = await open(a.caminho, 'r');
    try {
      const soma = createHash('sha1').update(String(a.bytes));
      for (const inicio of a.bytes > TRECHO ? [0, a.bytes - TRECHO] : [0]) {
        const { bytesRead, buffer } = await arquivo.read(Buffer.alloc(TRECHO), 0, TRECHO, inicio);
        soma.update(buffer.subarray(0, bytesRead));
      }
      const nova = soma.digest('hex');
      this.impressoes.set(chave, nova);
      return nova;
    } finally {
      await arquivo.close();
    }
  }

  async tagsDe(arquivo: Arquivo): Promise<string[]> {
    // Sem nenhuma tag gravada, não há por que ler os arquivos.
    if (!Object.keys(this.etiquetas).length) return [];
    const chave = await this.impressao(arquivo).catch(() => '');
    return (this.etiquetas[chave] ?? Object.values(this.etiquetas).find((e) => e.caminho === arquivo.caminho))?.tags ?? [];
  }

  async gravarTags(arquivo: Pick<Arquivo, 'caminho' | 'bytes' | 'modificado'>, tags: readonly string[]): Promise<void> {
    const chave = await this.impressao(arquivo), limpas = limparTags(tags);
    for (const [k, e] of Object.entries(this.etiquetas)) if (k === chave || e.caminho === arquivo.caminho) delete this.etiquetas[k];
    if (limpas.length) this.etiquetas[chave] = { tags: limpas, caminho: arquivo.caminho };
    await this.gravar('tags.json', this.etiquetas);
  }

  /** Uma gravação por vez, sempre em um arquivo novo que troca de lugar com o antigo. */
  private gravar(nome: string, dados: unknown): Promise<void> {
    const destino = join(this.onde, nome), texto = `${JSON.stringify(dados, null, 2)}\n`;
    const vez = this.fila.then(async () => {
      await mkdir(dirname(destino), { recursive: true });
      await writeFile(`${destino}.novo`, texto);
      await rename(`${destino}.novo`, destino);
    });
    this.fila = vez.catch(() => undefined);
    return vez;
  }
}
