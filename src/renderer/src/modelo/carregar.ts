import type { Pedido, Peca, Resposta } from './tipos';

/** Modelos guardados na memória para trocar de versão sem esperar. */
const GUARDADOS = 4;

type Leitor = (caminho: string) => Promise<Peca>;

const prontos = new Map<string, Promise<Peca>>();

/** Lê modelos em um trabalhador próprio, criado no primeiro pedido. */
function criarLeitor(separar: boolean): Leitor {
  const esperando = new Map<number, { ok: (p: Peca) => void; falhou: (e: Error) => void }>();
  let trabalhador: Worker | undefined, proximo = 0;

  const obterTrabalhador = (): Worker => {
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
  };

  return async (caminho) => {
    const bytes = await window.api.lerModelo(caminho);
    return new Promise((ok, falhou) => {
      const pedido: Pedido = { id: proximo++, nome: caminho, bytes, separar };
      esperando.set(pedido.id, { ok, falhou });
      obterTrabalhador().postMessage(pedido, [bytes.buffer]);
    });
  };
}

// Cada um tem o seu trabalhador: as capas na fila não atrasam o modelo que o usuário abriu.
const ler = criarLeitor(true), lerParaCapa = criarLeitor(false);

/** A data entra na chave: se o arquivo mudar, ele é lido de novo. */
export function carregar(caminho: string, modificado: number): Promise<Peca> {
  const chave = `${caminho}|${modificado}`, promessa = prontos.get(chave) ?? ler(caminho);
  prontos.delete(chave);
  prontos.set(chave, promessa);
  promessa.catch(() => prontos.delete(chave));
  if (prontos.size > GUARDADOS) prontos.delete(prontos.keys().next().value!);
  return promessa;
}

/** Não procura peças soltas nem ocupa o lugar dos modelos guardados. */
export const carregarParaCapa = (caminho: string, modificado: number): Promise<Peca> => prontos.get(`${caminho}|${modificado}`) ?? lerParaCapa(caminho);
