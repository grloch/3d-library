import { useId, useState } from 'react';
import { type FiltrosDePaletas, ONDE_BUSCAR } from '../filtros';
import { useLingua } from '../idioma';
import { BotaoIcone } from './Icone';

/** A busca do menu e, ao lado, onde ela procura. */
export function BuscaDePaletas({ filtros, aoFiltrar }: { filtros: FiltrosDePaletas; aoFiltrar: (f: FiltrosDePaletas) => void }) {
  const { t } = useLingua(), id = useId(), [aberta, setAberta] = useState(false), { busca, onde } = filtros, nomes = onde.map((x) => t.ondeBuscar[x]).join(', ');
  return (
    <div className="buscaDePaletas">
      <div className="linha">
        <input type="search" placeholder={t.buscar} aria-label={t.buscarEm(nomes)} title={t.buscarEm(nomes)} value={busca} onChange={(e) => aoFiltrar({ ...filtros, busca: e.target.value })} />
        <BotaoIcone icone="config" titulo={t.configurarBusca} ligado={aberta || onde.length < ONDE_BUSCAR.length} aoClicar={() => setAberta(!aberta)} />
      </div>
      {aberta && (
        <fieldset aria-describedby={id}>
          <legend>{t.buscarNos}</legend>
          {ONDE_BUSCAR.map((x) => (
            <label key={x} className="marcar"><input type="checkbox" checked={onde.includes(x)} disabled={onde.length === 1 && onde.includes(x)} onChange={(e) => aoFiltrar({ ...filtros, onde: ONDE_BUSCAR.filter((y) => (y === x ? e.target.checked : onde.includes(y))) })} /><span>{t.ondeBuscar[x]}</span></label>
          ))}
          <small id={id}>{t.buscaDica}</small>
        </fieldset>
      )}
    </div>
  );
}
