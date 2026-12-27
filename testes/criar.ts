import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** Cria uma pasta temporária com estes arquivos. */
export async function criar(arquivos: Record<string, string | Uint8Array>): Promise<string> {
  const raiz = await mkdtemp(join(tmpdir(), 'bib-'));
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    await mkdir(dirname(join(raiz, nome)), { recursive: true });
    await writeFile(join(raiz, nome), conteudo);
  }
  return raiz;
}
