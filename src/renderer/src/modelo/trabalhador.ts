import { lerModelo } from './ler';
import { montar } from './montar';
import type { Pedido, Resposta } from './tipos';

const responder = (r: Resposta, passar: Transferable[] = []): void => postMessage(r, { transfer: passar });

onmessage = ({ data: { id, nome, bytes } }: MessageEvent<Pedido>) => {
  try {
    const peca = montar(lerModelo(nome, bytes));
    responder({ id, peca }, [peca.posicoes.buffer, peca.normais.buffer, peca.deslocamentos.buffer]);
  } catch (erro) {
    responder({ id, erro: erro instanceof Error ? erro.message : String(erro) });
  }
};
