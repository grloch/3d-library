import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { BotaoIcone } from './Icone';

interface Props {
  valor: string;
  rotulo: string;
  vazio: string;
  /** Um texto de várias linhas. Enter grava; Shift e Enter pulam a linha. */
  longo?: boolean;
  travado?: boolean;
  /** Só com dois cliques, quando já há outro lápis por perto. */
  semLapis?: boolean;
  /** Pode devolver um aviso para mostrar. */
  aoSalvar: (texto: string) => Promise<string | void>;
  /** Como mostrar o valor. Sem isto, é só o texto. */
  children?: ReactNode;
}

/** Texto que vira um campo com dois cliques, ou pelo lápis. */
export function Editavel({ valor, rotulo, vazio, longo, travado, semLapis, aoSalvar, children }: Props) {
  const { t } = useLingua(), pedir = usePedido(), [rascunho, setRascunho] = useState<string | null>(null);
  const salvar = (): void => {
    if (rascunho === null) return;
    const novo = rascunho.trim();
    setRascunho(null);
    if (novo !== valor) pedir(() => aoSalvar(novo));
  };
  const tecla = (e: KeyboardEvent): void => {
    // O Esc desfaz a edição, sem fechar a janela.
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRascunho(null); }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); salvar(); }
  };
  if (rascunho !== null) {
    const campo = { value: rascunho, 'aria-label': rotulo, autoFocus: true, onBlur: salvar, onKeyDown: tecla };
    return longo ? <textarea rows={5} {...campo} onChange={(e) => setRascunho(e.target.value)} /> : <input {...campo} onChange={(e) => setRascunho(e.target.value)} />;
  }
  return (
    <div className="editavel" title={travado ? undefined : t.doisCliques} onDoubleClick={() => { if (!travado) setRascunho(valor); }}>
      <div className={valor ? 'texto' : 'texto vazio'}>{valor ? children ?? valor : vazio}</div>
      {!travado && !semLapis && <BotaoIcone icone="editar" titulo={t.editar(rotulo)} classe="discreto" aoClicar={() => setRascunho(valor)} />}
    </div>
  );
}
