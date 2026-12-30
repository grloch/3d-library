import { type ReactNode, useEffect, useId, useRef } from 'react';
import { useLingua } from '../idioma';
import { BotaoIcone } from './Icone';

interface Props {
  titulo: string;
  larga?: boolean;
  /** Não fecha com um clique fora, para não perder o que foi escrito. */
  firme?: boolean;
  /** Botões ao lado do de fechar. */
  botoes?: ReactNode;
  aoFechar: () => void;
  children: ReactNode;
}

/** Janela pequena, por cima do que estiver aberto. */
export function Janela({ titulo, larga, firme, botoes, aoFechar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null), id = useId(), { t } = useLingua();
  useEffect(() => { const d = dialogo.current; if (d && !d.open) { d.showModal(); d.querySelector<HTMLElement>('[data-foco]')?.focus(); } }, []);
  return (
    <dialog ref={dialogo} className={larga ? 'janela larga' : 'janela'} aria-labelledby={id} onClose={(e) => { if (e.target === e.currentTarget) aoFechar(); }} onClick={(e) => { if (!firme && e.target === dialogo.current) dialogo.current.close(); }}>
      <div className="barra"><h2 id={id}>{titulo}</h2><div className="icones">{botoes}<BotaoIcone icone="fechar" titulo={t.fechar} aoClicar={() => dialogo.current?.close()} /></div></div>
      <div className="conteudo">{children}</div>
    </dialog>
  );
}
