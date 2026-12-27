import { useEffect, useState } from 'react';
import type { Atualizacao } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';

export function Atualizador() {
  const { t } = useLingua(), pedir = usePedido(), [a, setA] = useState<Atualizacao>({ estado: 'nenhuma' });
  useEffect(() => {
    void window.api.atualizacao().then(setA);
    return window.api.aoAtualizar(setA);
  }, []);
  if (a.estado === 'nenhuma') return null;
  return (
    <div className="atualizador" role="status">
      <p>{a.estado === 'pronta' ? t.atualizacaoPronta(a.versao) : t.baixandoAtualizacao(a.porcento)}</p>
      {a.estado === 'pronta' && <button type="button" className="forte" onClick={() => pedir(() => window.api.instalarAtualizacao())}>{t.reiniciar}</button>}
    </div>
  );
}
