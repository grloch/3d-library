import { type ReactNode, useState } from 'react';
import { chaveDeTexto } from '../../../shared/tags';
import { type Ordem, ORDENS, type PastaDaBiblioteca } from '../../../shared/tipos';
import { type Contagem, type Filtros, nomeDaPasta } from '../filtros';
import { useLingua } from '../idioma';
import { useLembrado } from '../lembrado';
import { BotaoIcone, Icone } from './Icone';

interface Props {
  filtros: Filtros;
  aoFiltrar: (f: Partial<Filtros>) => void;
  total: number;
  /** As pastas do menu, com quantos projetos cada uma tem na busca atual. */
  pastas: { pasta: PastaDaBiblioteca; quantos: number }[];
  tags: Contagem[];
  ordem: Ordem;
  aoMudarOrdem: (o: Ordem) => void;
  podeAdicionar: boolean;
  aoAdicionar: () => void;
  aoEditarPasta: (p: PastaDaBiblioteca) => void;
  aoConfigurar: () => void;
  aoAjudar: () => void;
}

/** Parte do menu que abre e fecha, e continua assim da próxima vez. */
function Secao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  const [aberta, setAberta] = useLembrado(`secao:${id}`, true);
  return <details className="secao" open={aberta} onToggle={(e) => setAberta(e.currentTarget.open)}><summary>{titulo}</summary>{children}</details>;
}

export function Lateral({ filtros, aoFiltrar, total, pastas, tags, ordem, aoMudarOrdem, podeAdicionar, aoAdicionar, aoEditarPasta, aoConfigurar, aoAjudar }: Props) {
  const { t } = useLingua(), [aberto, setAberto] = useLembrado('menu', true), [procura, setProcura] = useState('');
  const marcada = (nome: string): boolean => filtros.tags.some((x) => chaveDeTexto(x) === chaveDeTexto(nome));
  // As marcadas ficam sempre à vista, para poder desmarcar.
  const visiveis = tags.filter((x) => marcada(x.nome) || chaveDeTexto(x.nome).includes(chaveDeTexto(procura.trim())));
  // Com uma pasta só, ela é o mesmo que "Todos".
  const unica = pastas.filter((p) => p.pasta.nivel === 0).length === 1, menu = unica ? pastas.slice(1) : pastas;
  const filtrando = filtros.busca.trim() !== '' || filtros.pasta !== null || filtros.tags.length > 0;
  const limpar = (): void => { aoFiltrar({ busca: '', pasta: null, tags: [] }); setProcura(''); };
  if (!aberto) {
    return (
      <header className="fechado">
        <BotaoIcone icone="expandir" titulo={t.abrirMenu} aoClicar={() => setAberto(true)} />
        {podeAdicionar && <BotaoIcone icone="mais" titulo={t.adicionarModelos} aoClicar={aoAdicionar} />}
        {filtrando && <BotaoIcone icone="fechar" titulo={t.limparFiltros} aoClicar={limpar} />}
        <BotaoIcone icone="config" titulo={t.configuracoes} aoClicar={aoConfigurar} />
        <BotaoIcone icone="ajuda" titulo={t.ajuda} aoClicar={aoAjudar} />
      </header>
    );
  }
  return (
    <header>
      <div className="topo"><h1>{t.app}</h1><BotaoIcone icone="recolher" titulo={t.fecharMenu} aoClicar={() => setAberto(false)} /></div>
      <input type="search" placeholder={t.buscar} aria-label={t.buscarDica} title={t.buscarDica} value={filtros.busca} onChange={(e) => aoFiltrar({ busca: e.target.value })} />
      {filtrando && <button type="button" className="comIcone" onClick={limpar}><Icone nome="fechar" />{t.limparFiltros}</button>}
      {podeAdicionar && <button type="button" className="forte comIcone" onClick={aoAdicionar}><Icone nome="mais" />{t.adicionarModelos}</button>}
      {total > 0 && (
        <label className="escolha">
          {t.ordenar}
          <select value={ordem} onChange={(e) => aoMudarOrdem(e.target.value as Ordem)}>
            {ORDENS.map((o) => <option key={o} value={o}>{t.ordens[o]}</option>)}
          </select>
        </label>
      )}
      {pastas.length > 0 && (
        <Secao id="pastas" titulo={t.pastas}>
          <nav aria-label={t.pastas}>
            <div><button type="button" aria-pressed={filtros.pasta === null} onClick={() => aoFiltrar({ pasta: null })}>{t.todos}<span>{total}</span></button></div>
            {menu.map(({ pasta: p, quantos }) => (
              <div key={p.caminho} style={{ paddingLeft: (p.nivel - (unica ? 1 : 0)) * 14 }}>
                <button type="button" title={p.descricao || p.caminho} aria-pressed={filtros.pasta === p.caminho} onClick={() => aoFiltrar({ pasta: p.caminho })}>{nomeDaPasta(p)}<span>{quantos}</span></button>
                <BotaoIcone icone="editar" titulo={t.editarPasta(nomeDaPasta(p))} classe="discreto" aoClicar={() => aoEditarPasta(p)} />
              </div>
            ))}
          </nav>
        </Secao>
      )}
      {tags.length > 0 && (
        <Secao id="tags" titulo={t.tags}>
          <input type="search" placeholder={t.buscarTag} aria-label={t.buscarTag} value={procura} onChange={(e) => setProcura(e.target.value)} />
          <div className="tags">
            {visiveis.map((x) => <button key={x.nome} type="button" className="tag" aria-pressed={marcada(x.nome)} onClick={() => aoFiltrar({ tags: marcada(x.nome) ? filtros.tags.filter((y) => chaveDeTexto(y) !== chaveDeTexto(x.nome)) : [...filtros.tags, x.nome] })}>{x.nome}<span>{x.quantos}</span></button>)}
          </div>
        </Secao>
      )}
      <div className="peDoMenu">
        <button type="button" className="comIcone" onClick={aoConfigurar}><Icone nome="config" />{t.configuracoes}</button>
        <button type="button" className="comIcone" onClick={aoAjudar}><Icone nome="ajuda" />{t.ajuda}</button>
      </div>
    </header>
  );
}
