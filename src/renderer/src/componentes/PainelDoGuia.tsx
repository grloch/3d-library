import { useEffect, useMemo, useRef, useState } from 'react';
import { type Cena, cenaDaEtapa, type Guia, lerGuia } from '../guia/guia';
import { useLingua } from '../idioma';
import { BlocoDoGuia } from './TextoDoGuia';

interface Props { caminho: string; modificado: number; aoMudarCena: (cena: Cena | null) => void; aoFechar: () => void }

/** O que foi marcado fica na pasta de dados do programa. O arquivo do guia não é alterado. */
function lerMarcados(chave: string): Set<string> {
  try {
    const lido: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return new Set(Array.isArray(lido) ? lido.filter((x) => typeof x === 'string') : []);
  } catch { return new Set(); }
}

export function PainelDoGuia({ caminho, modificado, aoMudarCena, aoFechar }: Props) {
  const { t } = useLingua(), chave = `guia:${caminho}`, lista = useRef<HTMLDivElement>(null);
  const [guia, setGuia] = useState<Guia | null>(null), [falhou, setFalhou] = useState(false);
  const [atual, setAtual] = useState(-1), [marcados, setMarcados] = useState(() => lerMarcados(chave));
  const etapas = useMemo(() => guia?.etapas ?? [], [guia]);

  useEffect(() => {
    let vale = true;
    window.api.lerGuia(caminho).then((x) => { if (vale) { setGuia(lerGuia(x)); setFalhou(false); } }, () => { if (vale) setFalhou(true); });
    return () => { vale = false; };
  }, [caminho, modificado]);
  useEffect(() => { aoMudarCena(cenaDaEtapa(etapas, atual)); }, [etapas, atual, aoMudarCena]);
  useEffect(() => () => aoMudarCena(null), [aoMudarCena]);

  const marcar = (item: string, sim: boolean): void => {
    const novos = new Set(marcados);
    if (sim) novos.add(item);
    else novos.delete(item);
    setMarcados(novos);
    try { localStorage.setItem(chave, JSON.stringify([...novos])); } catch { /* Sem espaço: vale só até fechar. */ }
  };
  const ir = (i: number): void => {
    // Escolher a etapa que já está aberta mostra o movimento de novo.
    if (i === atual) aoMudarCena(structuredClone(cenaDaEtapa(etapas, i)));
    setAtual(i);
    if (i < 0) lista.current?.scrollTo({ top: 0 });
    else lista.current?.querySelector(`[data-etapa="${i}"]`)?.scrollIntoView({ block: 'start' });
  };

  return (
    <aside className="guia">
      <div className="textoDoGuia" ref={lista}>
        <button type="button" onClick={aoFechar}>{t.verArquivos}</button>
        {falhou && <p className="aviso">{t.falhou}</p>}
        {guia?.partes.map((p, i) => {
          if (p.tipo === 'bloco') return <BlocoDoGuia key={i} bloco={p.bloco} guia={caminho} marcados={marcados} aoMarcar={marcar} />;
          const e = etapas[p.indice], feita = `etapa ${p.indice + 1}`;
          return (
            <section key={i} data-etapa={p.indice} className={p.indice === atual ? 'etapa atual' : 'etapa'}>
              <button type="button" className="tituloDaEtapa" aria-current={p.indice === atual ? 'step' : undefined} onClick={() => ir(p.indice)}>{p.indice + 1}. {e.titulo}</button>
              {e.blocos.map((b, j) => <BlocoDoGuia key={j} bloco={b} guia={caminho} marcados={marcados} aoMarcar={marcar} />)}
              <label><input type="checkbox" checked={marcados.has(feita)} onChange={(x) => marcar(feita, x.target.checked)} /> {t.feito}</label>
            </section>
          );
        })}
      </div>
      {etapas.length > 0 && (
        <nav className="passos" aria-label={t.comoMontar}>
          <button type="button" disabled={atual < 0} onClick={() => ir(atual - 1)}>{t.anterior}</button>
          <span role="status">{atual < 0 ? t.etapas(etapas.length) : t.etapaDe(atual + 1, etapas.length)}</span>
          <button type="button" className="forte" disabled={atual >= etapas.length - 1} onClick={() => ir(atual + 1)}>{atual < 0 ? t.comecar : t.proxima}</button>
        </nav>
      )}
    </aside>
  );
}
