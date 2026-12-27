import { type FormEvent, useState } from 'react';
import type { EdicaoDeProjeto, Versao } from '../../../shared/tipos';
import { nomeCurto } from '../filtros';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Janela } from './Janela';
import { EscolherMarcas } from './Marcas';

const ESTADOS = ['Original', 'Atual', 'Antiga'];

export function EditarVersao({ versao: v, aoSalvar, aoFechar }: { versao: Versao; aoSalvar: (e: EdicaoDeProjeto) => Promise<void>; aoFechar: () => void }) {
  const { t, estado: traduzir } = useLingua(), pedir = usePedido();
  const [resumo, setResumo] = useState(v.resumo), [estado, setEstado] = useState(ESTADOS.find((x) => x.toLowerCase() === v.estado.toLowerCase()) ?? v.estado), [escolha, setEscolha] = useState({ remix: v.remix, marcas: v.marcas });
  const salvar = (e: FormEvent): void => {
    e.preventDefault();
    pedir(async () => { await aoSalvar({ versao: { pasta: v.pasta, resumo, estado, ...escolha } }); aoFechar(); });
  };
  return (
    <Janela titulo={t.editar(v.pasta ? nomeCurto(v) : t.estaVersao)} aoFechar={aoFechar} firme>
      <form className="campos" onSubmit={salvar}>
        <label className="escolha">{t.descricaoDaVersao}<textarea data-foco rows={4} value={resumo} onChange={(e) => setResumo(e.target.value)} /></label>
        <label className="escolha">{t.situacao}
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">{t.semSituacao}</option>
            {[...new Set([...ESTADOS, ...(estado ? [estado] : []), ...(v.estado ? [v.estado] : [])])].filter((x, _, todos) => ESTADOS.includes(x) || !todos.some((y) => y !== x && y.toLowerCase() === x.toLowerCase())).map((x) => <option key={x} value={x}>{traduzir(x)}</option>)}
          </select>
        </label>
        <EscolherMarcas {...escolha} aoMudar={setEscolha} />
        <div className="acoes fim"><button type="submit" className="forte">{t.salvar}</button></div>
      </form>
    </Janela>
  );
}
