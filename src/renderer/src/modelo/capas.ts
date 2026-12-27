import { carregarParaCapa } from './carregar';
import { CAMERA_INICIAL, Visor } from './visor';

const LARGURA = 640;
const ALTURA = 380;

const prontas = new Map<string, Promise<string>>();
let visor: { tela: HTMLCanvasElement; desenhar: Visor } | undefined;
let fila: Promise<unknown> = Promise.resolve();

function obterVisor(): NonNullable<typeof visor> {
  if (visor) return visor;
  const tela = document.createElement('canvas');
  tela.style.cssText = `position:fixed;left:-9999px;width:${LARGURA}px;height:${ALTURA}px`;
  document.body.append(tela);
  return (visor = { tela, desenhar: new Visor(tela) });
}

async function desenhar(caminho: string, modificado: number): Promise<Blob> {
  const peca = await carregarParaCapa(caminho, modificado), { tela, desenhar: v } = obterVisor();
  v.mostrar(peca);
  v.pintar(CAMERA_INICIAL, 0, 0, 1);
  const png = await new Promise<Blob | null>((ok) => tela.toBlob(ok));
  if (!png) throw new Error('Não foi possível desenhar a capa.');
  await window.api.gravarCapa(caminho, new Uint8Array(await png.arrayBuffer()));
  return png;
}

/** Imagem do cartão. É desenhada uma vez por arquivo e guardada fora da pasta dos projetos. */
export function obterCapa(caminho: string, modificado: number): Promise<string> {
  const chave = `${caminho}|${modificado}`;
  let capa = prontas.get(chave);
  if (!capa) {
    capa = (async () => {
      const guardada = await window.api.lerCapa(caminho);
      if (guardada) return URL.createObjectURL(new Blob([guardada], { type: 'image/png' }));
      const vez = fila.then(() => desenhar(caminho, modificado));
      fila = vez.catch(() => undefined);
      return URL.createObjectURL(await vez);
    })();
    prontas.set(chave, capa);
  }
  return capa;
}
