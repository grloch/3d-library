import type { DragEvent } from 'react';
import type { Fonte } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { BotaoIcone } from './Icone';

/** Onde soltar ou escolher arquivos e pastas. */
export function SoltarFontes({ aoReceber, aoPegar }: { aoReceber: (arquivos: File[]) => void; aoPegar: (pedido: Promise<Fonte[]>) => void }) {
  const { t } = useLingua();
  const soltar = (e: DragEvent): void => { e.preventDefault(); e.stopPropagation(); aoReceber([...e.dataTransfer.files]); };
  return (
    <div className="soltar" onDragOver={(e) => e.preventDefault()} onDrop={soltar}>
      <p>{t.solteAqui}</p>
      <div className="acoes">
        <button type="button" onClick={() => aoPegar(window.api.escolherFontes('arquivos'))}>{t.escolherArquivos}</button>
        <button type="button" onClick={() => aoPegar(window.api.escolherFontes('pastas'))}>{t.escolherPasta}</button>
      </div>
    </div>
  );
}

export function ListaDeFontes({ fontes, aoTirar }: { fontes: readonly Fonte[]; aoTirar: (id: string) => void }) {
  const { t, tamanho } = useLingua();
  if (!fontes.length) return null;
  return <ul>{fontes.map((x) => <li key={x.id}><span>{x.nome}<small>{t.modelos(x.modelos)}{x.bytes > 0 && `, ${tamanho(x.bytes)}`}</small></span><BotaoIcone icone="fechar" titulo={t.tirarDaLista(x.nome)} aoClicar={() => aoTirar(x.id)} /></li>)}</ul>;
}

export function CopiarOuRecortar({ mover, aoMudar }: { mover: boolean; aoMudar: (mover: boolean) => void }) {
  const { t } = useLingua();
  return (
    <fieldset className="campos">
      <legend>{t.oQueFazer}</legend>
      <label className="marcar"><input type="radio" name="modo" checked={!mover} onChange={() => aoMudar(false)} /><span>{t.copiar}<small>{t.copiarDica}</small></span></label>
      <label className="marcar"><input type="radio" name="modo" checked={mover} onChange={() => aoMudar(true)} /><span>{t.recortar}<small>{t.recortarDica}</small></span></label>
    </fieldset>
  );
}
