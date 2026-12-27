import type { Pedido, Peca, Resposta } from './tipos';

/** Modelos guardados na memória para trocar de versão sem esperar. */
const GUARDADOS = 4;

const prontos = new Map<string, Promise<Peca>>();
const esperando = new Map<number, { ok: (p: Peca) => void; falhou: (e: Error) => void }>();
let trabalhador: Worker | undefined;
let proximo = 0;

function obterTrabalhador(): Worker {
  if (trabalhador) return trabalhador;
  trabalhador = new Worker(new URL('./trabalhador.ts', import.meta.url), { type: 'module' });
  trabalhador.onmessage = ({ data }: MessageEvent<Resposta>) => {
    const quem = esperando.get(data.id);
    esperando.delete(data.id);
    if ('peca' in data) quem?.ok(data.peca);
    else quem?.falhou(new Error(data.erro));
  };
  trabalhador.onerror = () => {
    for (const quem of esperando.values()) quem.falhou(new Error('A leitura do modelo parou.'));
    esperando.clear();
    trabalhador?.terminate();
    trabalhador = undefined;
  };
  return trabalhador;
}

async function ler(caminho: string): Promise<Peca> {
  const bytes = await window.api.lerModelo(caminho);
  return new Promise((ok, falhou) => {
    const pedido: Pedido = { id: proximo++, nome: caminho, bytes };
    esperando.set(pedido.id, { ok, falhou });
    obterTrabalhador().postMessage(pedido, [bytes.buffer]);
  });
}

/** A data entra na chave: se o arquivo mudar, ele é lido de novo. */
export function carregar(caminho: string, modificado: number): Promise<Peca> {
  const chave = `${caminho}|${modificado}`, promessa = prontos.get(chave) ?? ler(caminho);
  prontos.delete(chave);
  prontos.set(chave, promessa);
  promessa.catch(() => prontos.delete(chave));
  if (prontos.size > GUARDADOS) prontos.delete(prontos.keys().next().value!);
  return promessa;
}
