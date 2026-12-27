import { type FormEvent, useState } from 'react';
import { ehDaMontagem } from '../../../shared/nomes';
import { chaveDeTexto, limparTags, TAMANHO_MAXIMO_DA_TAG } from '../../../shared/tags';
import type { Arquivo, MudancaDeTags } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Janela } from './Janela';

interface Props { arquivo: Arquivo; conhecidas: string[]; aoMudar: () => Promise<void>; aoFechar: () => void }

/** As tags que já existem, para marcar com um clique, e um campo que filtra ou cria. */
export function JanelaDeTags({ arquivo, conhecidas, aoMudar, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido(), [texto, setTexto] = useState('');
  /** A tag que está sendo gravada. Vazio quando é a do campo de texto. */
  const [gravando, setGravando] = useState<string | null>(null);
  const mudar = (mudanca: MudancaDeTags, qual = ''): void => pedir(async () => {
    setGravando(qual);
    try { await window.api.mudarTags(arquivo.caminho, mudanca); await aoMudar(); } finally { setGravando(null); }
  });
  const usadas = new Set(arquivo.tags.map(chaveDeTexto)), todas = limparTags([...conhecidas, ...arquivo.tags]);
  const novas = limparTags(texto.split(',')), procura = chaveDeTexto(texto.trim());
  const adicionar = (e: FormEvent): void => {
    e.preventDefault();
    if (!novas.length || gravando !== null) return;
    mudar({ por: novas });
    setTexto('');
  };
  return (
    <Janela titulo={t.tagsDe(ehDaMontagem(arquivo.nome) ? t.pecaMontada : arquivo.nome)} aoFechar={aoFechar}>
      <form className="linha" onSubmit={adicionar}>
        <input data-foco value={texto} maxLength={TAMANHO_MAXIMO_DA_TAG * 4} placeholder={t.buscarOuCriarTag} aria-label={t.buscarOuCriarTag} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="forte comIcone" disabled={!novas.length || gravando !== null}>{gravando === '' && <span className="girando" />}{t.adicionar}</button>
      </form>
      {todas.length === 0 && <p>{t.semTagsAinda}</p>}
      <div className="tags">
        {todas.filter((x) => chaveDeTexto(x).includes(procura)).map((x) => {
          const usada = usadas.has(chaveDeTexto(x));
          return <button key={x} type="button" className="tag" aria-pressed={usada} aria-busy={gravando === x} disabled={gravando !== null} onClick={() => mudar(usada ? { tirar: [x] } : { por: [x] }, x)}>{gravando === x && <span className="girando" />}{x}</button>;
        })}
      </div>
    </Janela>
  );
}
