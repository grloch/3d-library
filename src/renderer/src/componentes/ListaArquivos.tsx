import { ehDaMontagem } from '../../../shared/nomes';
import type { Arquivo } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { BotaoIcone } from './Icone';

interface Props { arquivos: Arquivo[]; atual?: string; aoAbrir: (caminho: string) => void; aoAbrirGuia: (caminho: string) => void }

export function ListaArquivos({ arquivos, atual, aoAbrir, aoAbrirGuia }: Props) {
  const { t, tamanho, data } = useLingua(), pedir = usePedido();
  const peca = (a: Arquivo, texto: string) => <button type="button" className="peca" title={t.verEm3d} aria-pressed={a.caminho === atual} onClick={() => aoAbrir(a.caminho)}>{texto}</button>;
  const nome = (a: Arquivo) => {
    if (a.tipo === 'modelo') return peca(a, a.nome);
    if (a.tipo === 'guia') return <button type="button" className="peca documento" title={t.verGuia} onClick={() => aoAbrirGuia(a.caminho)}>{a.nome}</button>;
    if (a.tipo === 'documento') return <button type="button" className="peca documento" title={t.abrirDocumento} onClick={() => pedir(() => window.api.abrirDocumento(a.caminho))}>{a.nome}</button>;
    return <span>{a.nome}</span>;
  };
  return (
    <ul>
      {arquivos.filter((a) => a.tipo === 'modelo' && ehDaMontagem(a.nome)).map((a) => <li key={a.caminho}>{peca(a, t.pecaMontada)}</li>)}
      {arquivos.filter((a) => !ehDaMontagem(a.nome)).map((a) => (
        <li key={a.caminho}>
          {nome(a)}
          <span className="medida" title={data(a.modificado)}>{tamanho(a.bytes)}</span>
          {a.tipo === 'modelo' && <BotaoIcone icone="fatiador" titulo={t.abrirArquivo(a.nome)} classe="discreto" aoClicar={() => pedir(() => window.api.abrirModelo(a.caminho))} />}
        </li>
      ))}
    </ul>
  );
}
