import { type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { juntarNomes } from '../../../shared/amostra';
import { chaveDeTexto } from '../../../shared/tags';

interface Props { valor: string; opcoes: readonly string[]; /** Com nada escolhido. */ vazio: string; /** Quando a busca não acha nada. */ nenhum: string; foco?: boolean; aoMudar: (nome: string) => void }

/** Lista que filtra enquanto o usuário escreve. Só aceita os nomes que estão nela. */
export function EscolherNome({ valor, opcoes, vazio, nenhum, foco, aoMudar }: Props) {
  const id = useId(), ancora = `--${id.replace(/[^\w-]/g, '')}`, lista = useRef<HTMLUListElement>(null);
  // Nulo quando a lista está fechada.
  const [busca, setBusca] = useState<string | null>(null), [ativo, setAtivo] = useState(0), aberta = busca !== null;
  // O que já está na paleta aparece como foi escrito, mesmo fora da lista.
  const todos = juntarNomes([valor], opcoes), nomes = todos.filter((x) => chaveDeTexto(x).includes(chaveDeTexto(busca ?? '').trim()));
  useEffect(() => { if (aberta) lista.current?.showPopover(); else lista.current?.hidePopover(); }, [aberta]);
  useEffect(() => { lista.current?.children[ativo]?.scrollIntoView({ block: 'nearest' }); }, [ativo, aberta]);

  const abrir = (): void => { if (aberta) return; setBusca(''); setAtivo(Math.max(0, todos.indexOf(valor))); };
  const escolher = (nome: string | undefined): void => { if (!nome) return; aoMudar(nome); setBusca(null); };
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberta) return abrir();
      setAtivo((antes) => Math.min(Math.max(antes + (e.key === 'ArrowDown' ? 1 : -1), 0), Math.max(nomes.length - 1, 0)));
    } else if (e.key === 'Enter' && aberta) { e.preventDefault(); escolher(nomes[ativo]); }
    // Sem isto, Esc fecharia a paleta junto.
    else if (e.key === 'Escape' && aberta) { e.preventDefault(); setBusca(null); }
  };
  return (
    <>
      <input
        data-foco={foco || undefined} style={{ anchorName: ancora } as CSSProperties} role="combobox" aria-expanded={aberta} aria-controls={id} aria-autocomplete="list" aria-activedescendant={aberta && nomes.length ? `${id}-${ativo}` : undefined} autoComplete="off" spellCheck={false}
        value={busca ?? valor} placeholder={valor || vazio} onClick={abrir} onBlur={() => setBusca(null)} onKeyDown={tecla} onChange={(e) => { setBusca(e.target.value); setAtivo(0); }}
      />
      <ul ref={lista} id={id} popover="manual" className="opcoes" style={{ positionAnchor: ancora } as CSSProperties} role="listbox" onMouseDown={(e) => e.preventDefault()}>
        {nomes.map((x, i) => <li key={x} id={`${id}-${i}`} role="option" aria-selected={x === valor} className={i === ativo ? 'ativa' : ''} onClick={(e) => { e.preventDefault(); escolher(x); }}>{x}</li>)}
        {!nomes.length && <li className="nenhuma">{nenhum}</li>}
      </ul>
    </>
  );
}
