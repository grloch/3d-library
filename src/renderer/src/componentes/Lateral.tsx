import { type ComponentProps, type ReactNode, useState } from 'react';
import type { Paleta } from '../../../shared/amostra';
import { chaveDeTexto } from '../../../shared/tags';
import { type Ordem, ORDENS, type PastaDaBiblioteca } from '../../../shared/tipos';
import type { Tela } from '../App';
import { type Contagem, type Filtros, type FiltrosDePaletas, nomeDaPasta, SEM_FILTROS_DE_PALETAS } from '../filtros';
import { useLingua } from '../idioma';
import { BuscaDePaletas } from './BuscaDePaletas';
import { type Assunto, ASSUNTOS, nomesDosAssuntos } from './Configuracoes';
import { BotaoIcone, Icone } from './Icone';
import { MenuDasPaletas } from './MenuDasPaletas';
import { Secao } from './Secao';

type NomeDaParte = Tela | 'configuracoes';

interface Props {
  aberto: boolean;
  aoAlternarMenu: () => void;
  tela: Tela;
  aoTrocarTela: (t: Tela) => void;
  filtros: Filtros;
  aoFiltrar: (f: Partial<Filtros>) => void;
  total: number;
  /** As pastas do menu, com quantos projetos cada uma tem na busca atual. */
  pastas: { pasta: PastaDaBiblioteca; quantos: number }[];
  tags: Contagem[];
  ordem: Ordem;
  aoMudarOrdem: (o: Ordem) => void;
  paletas: Paleta[];
  filtrosDasPaletas: FiltrosDePaletas;
  aoFiltrarPaletas: (f: FiltrosDePaletas) => void;
  podeAdicionar: boolean;
  aoAdicionar: () => void;
  aoEditarPasta: (p: PastaDaBiblioteca) => void;
  versao: string;
  /** Sem um assunto, abre todos. */
  aoConfigurar: (assunto?: Assunto) => void;
  aoAjudar: () => void;
}

/** Continua na tela quando fechada, para abrir e fechar no mesmo movimento. Fechada, o teclado passa direto. */
function Parte({ aberta, children }: { aberta: boolean; children: ReactNode }) {
  return <div className={aberta ? 'parte aberta' : 'parte'} inert={!aberta}><div><div className="dentroDaParte">{children}</div></div></div>;
}

export function Lateral({ aberto, aoAlternarMenu, tela, aoTrocarTela, filtros, aoFiltrar, total, pastas, tags, ordem, aoMudarOrdem, paletas, filtrosDasPaletas: fp, aoFiltrarPaletas, podeAdicionar, aoAdicionar, aoEditarPasta, versao, aoConfigurar, aoAjudar }: Props) {
  const { t } = useLingua(), [procura, setProcura] = useState('');
  const marcada = (nome: string): boolean => filtros.tags.some((x) => chaveDeTexto(x) === chaveDeTexto(nome));
  // As marcadas ficam sempre à vista, para poder desmarcar.
  const visiveis = tags.filter((x) => marcada(x.nome) || chaveDeTexto(x.nome).includes(chaveDeTexto(procura.trim())));
  // Com uma pasta só, ela é o mesmo que "Todos".
  const unica = pastas.filter((p) => p.pasta.nivel === 0).length === 1, menu = unica ? pastas.slice(1) : pastas;
  const modelos = tela === 'modelos', filtrando = modelos ? filtros.busca.trim() !== '' || filtros.pasta !== null || filtros.tags.length > 0 : fp.busca.trim() !== '' || fp.marca !== null || fp.material !== null || fp.linha !== null;
  const limpar = (): void => { if (!modelos) return aoFiltrarPaletas({ ...SEM_FILTROS_DE_PALETAS, onde: fp.onde, falta: fp.falta }); aoFiltrar({ busca: '', pasta: null, tags: [] }); setProcura(''); };
  const assuntos = nomesDosAssuntos(t, versao);
  // Começam todos recolhidos, e só um fica aberto por vez.
  const [parte, setParte] = useState<NomeDaParte | null>(null);
  const irPara = (x: Tela): void => { setParte(x); aoTrocarTela(x); };
  const titulo = (qual: NomeDaParte, icone: ComponentProps<typeof Icone>['nome'], nome: string) => (
    <button type="button" className="tituloDoMenu" aria-expanded={parte === qual} aria-current={tela === qual ? 'page' : undefined} onClick={() => { if (parte === qual) setParte(null); else if (qual === 'configuracoes') setParte(qual); else irPara(qual); }}><Icone nome={icone} />{nome}</button>
  );
  const limpador = filtrando && <button type="button" className="comIcone limpador" onClick={limpar}><Icone nome="fechar" />{t.limparFiltros}</button>;
  if (!aberto) {
    return (
      <header className="fechado">
        <BotaoIcone icone="montar" titulo={t.telaModelos} ligado={modelos} aoClicar={() => irPara('modelos')} />
        <BotaoIcone icone="paleta" titulo={t.paletas} ligado={!modelos} aoClicar={() => irPara('paletas')} />
        {modelos && podeAdicionar && <BotaoIcone icone="mais" titulo={t.adicionarModelos} aoClicar={aoAdicionar} />}
        {!modelos && <BotaoIcone icone="carrinho" titulo={t.emFalta} ligado={fp.falta} aoClicar={() => aoFiltrarPaletas({ ...fp, falta: !fp.falta })} />}
        {filtrando && <BotaoIcone icone="fechar" titulo={t.limparFiltros} aoClicar={limpar} />}
        <BotaoIcone icone="config" titulo={t.configuracoes} aoClicar={() => aoConfigurar()} />
        <BotaoIcone icone="ajuda" titulo={t.ajuda} aoClicar={aoAjudar} />
        <BotaoIcone icone="expandir" titulo={t.abrirMenu} classe="alternarMenu" aoClicar={aoAlternarMenu} />
      </header>
    );
  }
  return (
    <header>
      <div className="partes">
        {titulo('modelos', 'montar', t.telaModelos)}
        {modelos && limpador}
        <Parte aberta={parte === 'modelos'}>
          <input type="search" placeholder={t.buscar} aria-label={t.buscarDica} title={t.buscarDica} value={filtros.busca} onChange={(e) => aoFiltrar({ busca: e.target.value })} />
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
        </Parte>
        {titulo('paletas', 'paleta', t.paletas)}
        {!modelos && limpador}
        <Parte aberta={parte === 'paletas'}>
          <BuscaDePaletas filtros={fp} aoFiltrar={aoFiltrarPaletas} />
          <MenuDasPaletas paletas={paletas} filtros={fp} aoFiltrar={aoFiltrarPaletas} />
        </Parte>
        {titulo('configuracoes', 'config', t.configuracoes)}
        <Parte aberta={parte === 'configuracoes'}>
          <nav aria-label={t.configuracoes}>{ASSUNTOS.map((a) => <div key={a}><button type="button" onClick={() => aoConfigurar(a)}>{assuntos[a]}</button></div>)}</nav>
        </Parte>
      </div>
      <div className="peDoMenu"><button type="button" className="tituloDoMenu" onClick={aoAjudar}><Icone nome="ajuda" />{t.ajuda}</button><BotaoIcone icone="recolher" titulo={t.fecharMenu} classe="alternarMenu" aoClicar={aoAlternarMenu} /></div>
    </header>
  );
}
