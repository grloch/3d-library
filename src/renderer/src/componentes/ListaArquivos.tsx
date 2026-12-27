import type { Arquivo } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';

interface Props { arquivos: Arquivo[]; atual?: string; aoAbrir: (caminho: string) => void; aoAbrirGuia: (caminho: string) => void }

export function ListaArquivos({ arquivos, atual, aoAbrir, aoAbrirGuia }: Props) {
  const { t, tamanho, data } = useLingua(), pedir = usePedido();
  const nome = (a: Arquivo) => {
    if (a.tipo === 'modelo') return <button type="button" className="peca" title={t.verEm3d} aria-pressed={a.caminho === atual} onClick={() => aoAbrir(a.caminho)}>{a.nome}</button>;
    if (a.tipo === 'guia') return <button type="button" className="peca documento" title={t.verGuia} onClick={() => aoAbrirGuia(a.caminho)}>{a.nome}</button>;
    if (a.tipo === 'documento') return <button type="button" className="peca documento" title={t.abrirDocumento} onClick={() => pedir(() => window.api.abrirDocumento(a.caminho))}>{a.nome}</button>;
    return <span>{a.nome}</span>;
  };
  return <ul>{arquivos.map((a) => <li key={a.caminho}>{nome(a)}<span title={data(a.modificado)}>{tamanho(a.bytes)}</span></li>)}</ul>;
}
