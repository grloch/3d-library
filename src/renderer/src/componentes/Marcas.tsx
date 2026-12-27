import { type FormEvent, useState } from 'react';
import { type Cor, CORES, limparMarcas, type Marca } from '../../../shared/marcas';
import { chaveDeTexto, limparTags, TAMANHO_MAXIMO_DA_TAG } from '../../../shared/tags';
import type { Versao } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { corDa, useMarcas } from '../marcas';
import { BotaoIcone } from './Icone';

/** A situação, o remix e as marcas de uma versão. */
export function Selos({ versao: v }: { versao: Versao }) {
  const { t, estado } = useLingua(), marcas = useMarcas();
  return (
    <>
      {v.estado && <span className="estado">{estado(v.estado)}</span>}
      {v.remix && <span className="estado remix">{t.remix}</span>}
      {v.marcas.map((x) => <span key={x} className={`estado ${corDa(marcas, x)}`}>{x}</span>)}
    </>
  );
}

interface Escolha { remix: boolean; marcas: string[] }
export function EscolherMarcas({ remix, marcas, aoMudar }: Escolha & { aoMudar: (e: Escolha) => void }) {
  const { t } = useLingua(), conhecidas = useMarcas(), usadas = new Set(marcas.map(chaveDeTexto));
  return (
    <fieldset className="campos">
      <legend>{t.marcas}</legend>
      <label className="marcar"><input type="checkbox" checked={remix} onChange={(e) => aoMudar({ remix: e.target.checked, marcas })} /><span>{t.remix}<small>{t.remixDica}</small></span></label>
      {limparTags([...conhecidas.map((m) => m.nome), ...marcas]).map((x) => (
        <label key={x} className="marcar"><input type="checkbox" checked={usadas.has(chaveDeTexto(x))} onChange={(e) => aoMudar({ remix, marcas: e.target.checked ? [...marcas, x] : marcas.filter((y) => chaveDeTexto(y) !== chaveDeTexto(x)) })} /><span className={`estado ${corDa(conhecidas, x)}`}>{x}</span></label>
      ))}
      <p>{t.marcasDica}</p>
    </fieldset>
  );
}

/** Em Configurações: criar, mudar a cor e tirar. */
export function ListaDeMarcas({ aoMudar }: { aoMudar: (m: Marca[]) => void }) {
  const { t } = useLingua(), marcas = useMarcas(), [nome, setNome] = useState(''), [cor, setCor] = useState<Cor>('azul');
  const cores = (valor: Cor, mudar: (c: Cor) => void, rotulo: string) => <select className="corDaMarca" aria-label={rotulo} value={valor} onChange={(e) => mudar(e.target.value as Cor)}>{CORES.map((c) => <option key={c} value={c}>{t.cores[c]}</option>)}</select>;
  const criar = (e: FormEvent): void => {
    e.preventDefault();
    aoMudar(limparMarcas([...marcas, { nome, cor }]) ?? marcas);
    setNome('');
  };
  return (
    <>
      <ul>
        {marcas.map((m) => (
          <li key={m.nome}>
            <span><span className={`estado cor-${m.cor}`}>{m.nome}</span></span>
            {cores(m.cor, (c) => aoMudar(marcas.map((x) => (x === m ? { ...m, cor: c } : x))), t.corDaMarca(m.nome))}
            <BotaoIcone icone="fechar" titulo={t.tirarMarca(m.nome)} aoClicar={() => aoMudar(marcas.filter((x) => x !== m))} />
          </li>
        ))}
      </ul>
      <form className="linha" onSubmit={criar}>
        <input value={nome} maxLength={TAMANHO_MAXIMO_DA_TAG} placeholder={t.novaMarca} aria-label={t.novaMarca} onChange={(e) => setNome(e.target.value)} />
        {cores(cor, setCor, t.corDaMarca(nome))}
        <button type="submit" disabled={!nome.trim()}>{t.adicionar}</button>
      </form>
    </>
  );
}
