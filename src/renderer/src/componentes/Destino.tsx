import { useState } from 'react';
import type { PastaDaBiblioteca, Projeto } from '../../../shared/tipos';
import { dentroDe, nomeDaPasta } from '../filtros';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Janela } from './Janela';

export interface Destino { caminho: string; nova: string }

export function EscolherDestino({ arvore, destino, aoMudar }: { arvore: PastaDaBiblioteca[]; destino: Destino; aoMudar: (d: Destino) => void }) {
  const { t } = useLingua();
  return (
    <>
      <label className="escolha">{t.pastaDeDestino}
        <select value={destino.caminho} onChange={(e) => aoMudar({ ...destino, caminho: e.target.value })}>
          {arvore.map((p) => <option key={p.caminho} value={p.caminho} title={p.caminho}>{'\u00a0\u00a0\u00a0'.repeat(p.nivel) + nomeDaPasta(p)}</option>)}
        </select>
      </label>
      <label className="escolha">{t.novaPasta}<input value={destino.nova} placeholder={t.opcional} onChange={(e) => aoMudar({ ...destino, nova: e.target.value })} /></label>
    </>
  );
}

interface Props { projeto: Projeto; arvore: PastaDaBiblioteca[]; aoMover: () => Promise<void>; aoFechar: () => void }
export function JanelaMover({ projeto, arvore, aoMover, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido(), pastas = arvore.filter((p) => !dentroDe(projeto.caminho, p.caminho));
  const [destino, setDestino] = useState<Destino>(() => ({ caminho: pastas.findLast((p) => dentroDe(p.caminho, projeto.caminho))?.caminho ?? pastas[0]?.caminho ?? '', nova: '' })), [indo, setIndo] = useState(false);
  const mover = async (): Promise<string> => {
    setIndo(true);
    try { await window.api.moverProjeto(projeto.caminho, destino.caminho, destino.nova); } finally { setIndo(false); }
    await aoMover();
    return t.projetoMovido(projeto.nome);
  };
  return (
    <Janela titulo={t.moverProjeto(projeto.nome)} aoFechar={aoFechar}>
      <EscolherDestino arvore={pastas} destino={destino} aoMudar={setDestino} />
      <p>{t.moverDica}</p>
      <div className="acoes fim"><button type="button" className="forte" disabled={indo || !destino.caminho} onClick={() => pedir(mover)}>{t.mover}</button></div>
    </Janela>
  );
}
