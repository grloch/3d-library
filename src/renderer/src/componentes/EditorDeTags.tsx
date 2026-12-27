import { type FormEvent, useId, useState } from 'react';
import { chaveDeTexto, limparTags, TAMANHO_MAXIMO_DA_TAG } from '../../../shared/tags';
import type { Arquivo } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';

interface Props { arquivo: Arquivo; conhecidas: string[]; aoMudar: () => Promise<void> }

export function EditorDeTags({ arquivo, conhecidas, aoMudar }: Props) {
  const { t } = useLingua(), pedir = usePedido(), lista = useId(), [nova, setNova] = useState('');
  const gravar = (tags: string[]): void => pedir(async () => { await window.api.gravarTags(arquivo.caminho, tags); await aoMudar(); });
  const adicionar = (e: FormEvent): void => {
    e.preventDefault();
    const novas = limparTags(nova.split(','));
    if (novas.length) gravar([...arquivo.tags, ...novas]);
    setNova('');
  };
  const usadas = new Set(arquivo.tags.map(chaveDeTexto));
  return (
    <div className="editor" role="group" aria-label={t.tagsDe(arquivo.nome)}>
      <h3>{t.tags}</h3>
      {arquivo.tags.length > 0 && (
        <div className="tags">
          {arquivo.tags.map((x) => <span key={x} className="tag">{x}<button type="button" className="tirar" aria-label={t.tirarTag(x)} title={t.tirarTag(x)} onClick={() => gravar(arquivo.tags.filter((y) => y !== x))}>×</button></span>)}
        </div>
      )}
      <form onSubmit={adicionar}>
        <input list={lista} value={nova} maxLength={TAMANHO_MAXIMO_DA_TAG * 4} placeholder={t.novaTag} aria-label={t.novaTag} onChange={(e) => setNova(e.target.value)} />
        <datalist id={lista}>{conhecidas.filter((x) => !usadas.has(chaveDeTexto(x))).map((x) => <option key={x} value={x} />)}</datalist>
        <button type="submit">{t.adicionar}</button>
      </form>
    </div>
  );
}
