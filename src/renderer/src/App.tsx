import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { limparFabricantes, limparMateriais, limparPaletas } from '../../shared/amostra';
import type { Marca } from '../../shared/marcas';
import { chaveDeTexto } from '../../shared/tags';
import type { Biblioteca, PastaDaBiblioteca, Preferencias } from '../../shared/tipos';
import { Adicionar } from './componentes/Adicionar';
import { Ajuda } from './componentes/Ajuda';
import { Atualizador } from './componentes/Atualizador';
import { Cabecalho } from './componentes/Cabecalho';
import { CartaoProjeto } from './componentes/CartaoProjeto';
import { type Assunto, BotaoPastas, Configuracoes } from './componentes/Configuracoes';
import { EditarPasta } from './componentes/EditarPasta';
import { BotaoIcone } from './componentes/Icone';
import { Fila } from './componentes/Fila';
import { Janela3d } from './componentes/Janela3d';
import { Lateral } from './componentes/Lateral';
import { Paletas } from './componentes/Paletas';
import { agrupar, contarTags, dentroDe, filtrar, type Filtros, mesmoNome, nomeDaPasta, ordenar, SEM_FILTROS_DE_PALETAS } from './filtros';
import { useLembrado, useOndeBuscar } from './lembrado';
import { alternar } from './fila';
import { ContextoDaLingua, criarLingua } from './idioma';
import { ContextoDasMarcas } from './marcas';
import { Recado } from './recado';

export type Tela = 'modelos' | 'paletas';
const TEMPO_DO_RECADO_MS = 2600;
const SEM_FILTROS: Filtros = { busca: '', pasta: null, tags: [] };
/** A janela aberta pelo menu. */
type Aberta = { tipo: 'ajuda' } | { tipo: 'configuracoes'; assunto?: Assunto } | { tipo: 'adicionar'; soltos: File[] } | { tipo: 'pasta'; pasta: PastaDaBiblioteca };

const VAZIA: Biblioteca = { pastas: [], arvore: [], projetos: [], fila: [] };

export function App({ inicio }: { inicio: Preferencias }) {
  const [escolha, setEscolha] = useState(inicio.idioma), lingua = useMemo(() => criarLingua(escolha, inicio.idiomasDoSistema), [escolha, inicio]), { t } = lingua;
  const [marcas, setMarcas] = useState(inicio.marcas), emUso = useMemo<Marca[]>(() => marcas ?? [{ nome: t.marcasIniciais[0], cor: 'vermelho' }, { nome: t.marcasIniciais[1], cor: 'amarelo' }], [marcas, t]);
  const [menuAberto, setMenuAberto] = useLembrado('menu', true);
  const [ordem, setOrdem] = useState(inicio.ordem), [tela, setTela] = useState<Tela>('modelos'), [paletas, setPaletas] = useState(inicio.paletas), [fabricantes, setFabricantes] = useState(inicio.fabricantes), [materiais, setMateriais] = useState(inicio.materiais), [filtrosDasPaletas, setFiltrosDasPaletas] = useState(SEM_FILTROS_DE_PALETAS), [ondeBuscar, setOndeBuscar] = useOndeBuscar();
  const [biblioteca, setBiblioteca] = useState<Biblioteca | null>(null), [filtros, setFiltros] = useState(SEM_FILTROS);
  const [aberto, setAberto] = useState<{ projeto: string; versao: string; guia: boolean } | null>(null), [recado, setRecado] = useState({ texto: '', ver: false });
  const [janela, setJanela] = useState<Aberta | null>(null), balao = useRef<HTMLDivElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const mudarFila = (nova: string[]): void => { setBiblioteca((b) => b && { ...b, fila: nova }); void window.api.mudarFila(nova); };
  const espera = useRef(0), leitura = useRef(0);

  const avisar = useCallback((texto: string) => {
    setRecado({ texto, ver: true });
    // Abrir de novo põe o recado por cima da janela que estiver aberta.
    balao.current?.hidePopover();
    balao.current?.showPopover();
    clearTimeout(espera.current);
    espera.current = window.setTimeout(() => { setRecado({ texto, ver: false }); balao.current?.hidePopover(); }, TEMPO_DO_RECADO_MS);
  }, []);
  const fechar = useCallback(() => setAberto(null), []), fecharJanela = useCallback(() => setJanela(null), []);
  const trocar = useCallback((versao: string) => setAberto((antes) => antes && { ...antes, versao }), []);
  const mudarFiltros = useCallback((f: Partial<Filtros>) => setFiltros((antes) => ({ ...antes, ...f })), []);
  const listar = useCallback(async () => {
    const vez = ++leitura.current, nova = await window.api.listar();
    // Se outra leitura começou depois, esta já está velha.
    if (vez === leitura.current) setBiblioteca(nova);
  }, []);

  useEffect(() => {
    void listar();
    return window.api.aoMudar(() => void listar());
  }, [listar]);
  useEffect(() => { document.documentElement.lang = lingua.idioma; document.title = t.app; }, [lingua, t]);

  const { pastas, arvore, projetos, fila } = biblioteca ?? VAZIA;
  const tags = useMemo(() => contarTags(projetos), [projetos]);
  // Uma pasta ou uma tag que deixou de existir não pode esconder tudo.
  const valendo = useMemo<Filtros>(() => ({
    busca: filtros.busca,
    pasta: arvore.some((p) => p.caminho === filtros.pasta) ? filtros.pasta : null,
    tags: filtros.tags.filter((x) => tags.some((y) => chaveDeTexto(y.nome) === chaveDeTexto(x))),
  }), [filtros, arvore, tags]);
  // Uma marca ou uma linha que saiu não pode esconder as outras.
  const valendoNasPaletas = { ...filtrosDasPaletas, onde: ondeBuscar, marca: paletas.some((p) => filtrosDasPaletas.marca !== null && mesmoNome(p.marca, filtrosDasPaletas.marca)) ? filtrosDasPaletas.marca : null, material: paletas.some((p) => p.material !== '' && filtrosDasPaletas.material !== null && mesmoNome(p.material, filtrosDasPaletas.material)) ? filtrosDasPaletas.material : null, linha: paletas.some((p) => p.id === filtrosDasPaletas.linha) ? filtrosDasPaletas.linha : null };
  const achados = useMemo(() => ordenar(filtrar(projetos, { ...valendo, pasta: null }), ordem), [projetos, valendo, ordem]);
  const escolhida = arvore.find((p) => p.caminho === valendo.pasta);
  const visiveis = useMemo(() => (escolhida ? [{ pasta: escolhida, lista: achados.filter((p) => dentroDe(escolhida.caminho, p.caminho)) }].filter((g) => g.lista.length) : agrupar(achados, arvore)), [achados, arvore, escolhida]);
  const projetoAberto = aberto && projetos.find((p) => p.caminho === aberto.projeto);

  return (
    <ContextoDaLingua value={lingua}>
     <ContextoDasMarcas value={emUso}>
      <Recado value={avisar}>
        <Cabecalho />
        <div className="pagina" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const soltos = [...e.dataTransfer.files]; if (soltos.length && arvore.length) setJanela({ tipo: 'adicionar', soltos }); }}>
          <Lateral
            aberto={menuAberto} aoAlternarMenu={() => setMenuAberto(!menuAberto)}
            tela={tela} aoTrocarTela={setTela}
            filtros={valendo} aoFiltrar={mudarFiltros} total={achados.length} tags={tags}
            pastas={arvore.map((pasta) => ({ pasta, quantos: achados.filter((p) => dentroDe(pasta.caminho, p.caminho)).length }))}
            ordem={ordem} aoMudarOrdem={(o) => { setOrdem(o); void window.api.mudarOrdem(o); }}
            paletas={paletas} filtrosDasPaletas={valendoNasPaletas} aoFiltrarPaletas={(f) => { setFiltrosDasPaletas(f); if (f.onde !== ondeBuscar) setOndeBuscar(f.onde); }}
            podeAdicionar={arvore.length > 0} aoAdicionar={() => setJanela({ tipo: 'adicionar', soltos: [] })} aoEditarPasta={(pasta) => setJanela({ tipo: 'pasta', pasta })}
            versao={inicio.versao} aoConfigurar={(assunto) => setJanela({ tipo: 'configuracoes', assunto })} aoAjudar={() => setJanela({ tipo: 'ajuda' })}
          />
          {tela === 'paletas' && <main><Paletas paletas={paletas} fabricantes={fabricantes} materiais={materiais} filtros={valendoNasPaletas} aoMudar={(p) => { const limpas = limparPaletas(p); setPaletas(limpas); void window.api.mudarPaletas(limpas); }} /></main>}
          {tela === 'modelos' && <main>
            {!biblioteca && <p>{t.lendo}</p>}
            {biblioteca && !pastas.length && <div className="inicio"><h2>{t.boasVindas}</h2><p>{t.boasVindasTexto}</p><div className="acoes"><BotaoPastas aoMudar={listar} forte /><button type="button" onClick={() => setJanela({ tipo: 'ajuda' })}>{t.comoFunciona}</button></div></div>}
            {pastas.length > 0 && !projetos.length && <p>{t.semModelos}</p>}
            {projetos.length > 0 && !visiveis.length && <div><p>{t.nadaEncontrado}</p><button type="button" onClick={() => setFiltros(SEM_FILTROS)}>{t.limparFiltros}</button></div>}
            <div className="grupos">{visiveis.map(({ pasta, lista }) => (
              <div key={pasta.caminho} className="grupo">
                <div className="assunto"><h2>{nomeDaPasta(pasta)}</h2><BotaoIcone icone="editar" titulo={t.editarPasta(nomeDaPasta(pasta))} classe="discreto" aoClicar={() => setJanela({ tipo: 'pasta', pasta })} /></div>
                {pasta.descricao && <p className="descricao">{pasta.descricao}</p>}
                <div className="lista">{lista.map((p) => <CartaoProjeto key={p.caminho} projeto={p} aoAbrir={(versao, guia = false) => setAberto({ projeto: p.caminho, versao, guia })} aoEscolherTag={(x) => mudarFiltros({ tags: [x] })} fila={fila} aoAlternarFila={(v) => mudarFila(alternar(fila, v))} aoArrastar={setArrastando} />)}</div>
              </div>
            ))}</div>
          </main>}
        </div>
        <Fila projetos={projetos} fila={fila} recebendo={arrastando} aoMudar={mudarFila} aoAbrir={(projeto, versao) => setAberto({ projeto, versao, guia: false })} />
        <Atualizador />
        {aberto && projetoAberto && <Janela3d key={aberto.projeto} projeto={projetoAberto} versao={aberto.versao} comGuia={aberto.guia} tags={tags.map((x) => x.nome)} arvore={arvore} fila={fila} aoAlternarFila={(v) => mudarFila(alternar(fila, v))} aoTrocar={trocar} aoFechar={fechar} aoMudar={listar} />}
        {janela?.tipo === 'ajuda' && <Ajuda aoFechar={fecharJanela} />}
        {janela?.tipo === 'configuracoes' && <Configuracoes key={janela.assunto ?? 'todos'} assunto={janela.assunto} pastas={pastas} materiais={materiais} aoMudarMateriais={(m) => { const limpos = limparMateriais(m); setMateriais(limpos); void window.api.mudarMateriais(limpos); }} fabricantes={fabricantes} aoMudarFabricantes={(f) => { const limpos = limparFabricantes(f); setFabricantes(limpos); void window.api.mudarFabricantes(limpos); }} temTags={tags.length > 0} escolha={escolha} versao={inicio.versao} aoMudarIdioma={(i) => { setEscolha(i); void window.api.mudarIdioma(i); }} aoMudarMarcas={(m) => { setMarcas(m); void window.api.mudarMarcas(m); }} aoMudar={listar} aoFechar={fecharJanela} />}
        {janela?.tipo === 'adicionar' && <Adicionar arvore={arvore} pasta={valendo.pasta} soltos={janela.soltos} aoMudar={listar} aoFechar={fecharJanela} />}
        {janela?.tipo === 'pasta' && <EditarPasta pasta={janela.pasta} aoMudar={listar} aoFechar={fecharJanela} />}
        <div ref={balao} popover="manual" className={recado.ver ? 'recado ver' : 'recado'} role="status">{recado.texto}</div>
      </Recado>
     </ContextoDasMarcas>
    </ContextoDaLingua>
  );
}
