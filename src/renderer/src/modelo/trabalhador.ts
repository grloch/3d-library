import { lerModelo } from './ler';
import { montarMesas } from './mesas';
import { montar } from './montar';
import type { Pedido, Resposta } from './tipos';

const responder = (r: Resposta, passar: Transferable[] = []): void => postMessage(r, { transfer: passar });

onmessage = ({ data: { id, modo, arquivos } }: MessageEvent<Pedido>) => {
  try {
    const peca = modo === 'mesas' ? montarMesas(arquivos) : montar(lerModelo(arquivos[0].nome, arquivos[0].bytes), modo === 'peca');
    responder({ id, peca }, [peca.posicoes.buffer, peca.normais.buffer, peca.deslocamentos.buffer]);
  } catch (erro) {
    responder({ id, erro: erro instanceof Error ? erro.message : String(erro) });
  }
};
