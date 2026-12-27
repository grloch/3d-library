import { type DragEvent, useState } from 'react';
import type { Projeto } from '../../../shared/tipos';
import { nomeCurto } from '../filtros';
import { useLingua } from '../idioma';
import { useLembrado } from '../lembrado';
import { mudarDeLugar } from '../fila';
import { Capa } from './Capa';
import { BotaoIcone, Icone } from './Icone';

/** O que vai no arrasto: o caminho da versão. Diferente de arquivos soltos, que abrem a janela de adicionar. */
const TIPO = 'application/x-3d-library-versao';
export const arrastarVersao = (e: DragEvent, versao: string): void => { e.dataTransfer.setData(TIPO, versao); e.dataTransfer.effectAllowed = 'move'; };

interface Props {
  projetos: Projeto[];
  /** Caminhos das versões, na ordem de imprimir. */
  fila: string[];
  /** Um cartão da biblioteca está sendo arrastado: a fila aparece, mesmo vazia, para recebê-lo. */
  recebendo: boolean;
  aoMudar: (fila: string[]) => void;
  aoAbrir: (projeto: string, versao: string) => void;
}

/** Lista manual do que imprimir. Não manda nada para a impressora. */
export function Fila({ projetos, fila, recebendo, aoMudar, aoAbrir }: Props) {
  const { t } = useLingua(), [lembrada, setAberta] = useLembrado('fila', true), [alvo, setAlvo] = useState<number | null>(null);
  const aberta = lembrada || recebendo;
  if (!fila.length && !recebendo) return null;

  const passar = (e: DragEvent, lugar: number): void => {
    if (!e.dataTransfer.types.includes(TIPO)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (lugar !== alvo) setAlvo(lugar);
  };
  /** Na metade esquerda do cartão entra antes dele; na direita, depois. */
  const lado = (e: DragEvent, i: number): number => { const c = e.currentTarget.getBoundingClientRect(); return e.clientX < c.left + c.width / 2 ? i : i + 1; };
  const soltar = (e: DragEvent): void => {
    const versao = e.dataTransfer.getData(TIPO);
    if (!versao) return;
    e.preventDefault();
    e.stopPropagation();
    aoMudar(mudarDeLugar(fila, versao, alvo ?? fila.length));
    setAlvo(null);
  };
  return (
    <div className={aberta ? 'fila aberta' : 'fila'} role="region" aria-label={t.fila} onDragOver={(e) => passar(e, fila.length)} onDrop={soltar} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAlvo(null); }}>
      <button type="button" className="forte comIcone" aria-expanded={aberta} onClick={() => setAberta(!lembrada)}><Icone nome="fila" />{t.fila} ({fila.length})</button>
      {aberta && (
        <ol>
          {fila.map((caminho, i) => {
            const p = projetos.find((x) => x.versoes.some((v) => v.caminho === caminho)), v = p?.versoes.find((x) => x.caminho === caminho);
            const nome = p?.nome ?? caminho.split(/[\\/]/).slice(-2).join(' / ');
            return (
              <li key={caminho} className={alvo === i ? 'antes' : alvo === i + 1 && i === fila.length - 1 ? 'depois' : ''} draggable onDragStart={(e) => arrastarVersao(e, caminho)} onDragEnd={() => setAlvo(null)} onDragOver={(e) => passar(e, lado(e, i))}>
                <button
                  type="button" className="itemDaFila" disabled={!p} title={t.filaDica}
                  onClick={() => { if (p) aoAbrir(p.caminho, caminho); }}
                  onKeyDown={(e) => { const passo = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 2 : 0; if (passo) { e.preventDefault(); aoMudar(mudarDeLugar(fila, caminho, Math.max(0, i + passo))); } }}
                >
                  <span className="capaDaFila">{v && <Capa versao={v} />}</span>
                  <strong>{nome}</strong>
                  <small>{v ? (v.pasta ? nomeCurto(v) : t.estaVersao) : t.pastaIndisponivel}</small>
                </button>
                <BotaoIcone icone="fechar" titulo={t.tirarDaFila(nome)} classe="discreto" aoClicar={() => aoMudar(fila.filter((x) => x !== caminho))} />
              </li>
            );
          })}
          {recebendo && <li className="solteNaFila">{t.solteNaFila}</li>}
        </ol>
      )}
    </div>
  );
}
