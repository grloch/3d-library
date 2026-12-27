import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { chaveDeTexto } from '../../shared/tags';
import type { Biblioteca, Preferencias } from '../../shared/tipos';
import { Atualizador } from './componentes/Atualizador';
import { CartaoProjeto } from './componentes/CartaoProjeto';
import { Janela3d } from './componentes/Janela3d';
import { BotaoPastas, Lateral } from './componentes/Lateral';
import { contarTags, filtrar, type Filtros, gruposDe, nomeDoGrupo, ordenar } from './filtros';
import { ContextoDaLingua, criarLingua } from './idioma';
import { Recado } from './recado';

const TEMPO_DO_RECADO_MS = 2600;
const SEM_FILTROS: Filtros = { busca: '', grupo: null, tags: [] };

export function App({ inicio }: { inicio: Preferencias }) {
  const [escolha, setEscolha] = useState(inicio.idioma), lingua = useMemo(() => criarLingua(escolha, inicio.idiomasDoSistema), [escolha, inicio]), { t } = lingua;
  const [ordem, setOrdem] = useState(inicio.ordem);
  const [biblioteca, setBiblioteca] = useState<Biblioteca | null>(null), [filtros, setFiltros] = useState(SEM_FILTROS);
  const [aberto, setAberto] = useState<{ projeto: string; versao: string; guia: boolean } | null>(null), [recado, setRecado] = useState({ texto: '', ver: false });
  const espera = useRef(0), leitura = useRef(0);

  const avisar = useCallback((texto: string) => {
    setRecado({ texto, ver: true });
    clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setRecado({ texto, ver: false }), TEMPO_DO_RECADO_MS);
  }, []);
  const fechar = useCallback(() => setAberto(null), []);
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

  const { pastas, projetos } = biblioteca ?? { pastas: [], projetos: [] };
  const grupos = useMemo(() => gruposDe(projetos), [projetos]), tags = useMemo(() => contarTags(projetos), [projetos]);
  // Um grupo ou uma tag que deixou de existir não pode esconder tudo.
  const valendo = useMemo<Filtros>(() => ({
    busca: filtros.busca,
    grupo: filtros.grupo !== null && grupos.includes(filtros.grupo) ? filtros.grupo : null,
    tags: filtros.tags.filter((x) => tags.some((y) => chaveDeTexto(y.nome) === chaveDeTexto(x))),
  }), [filtros, grupos, tags]);
  const achados = useMemo(() => ordenar(filtrar(projetos, { ...valendo, grupo: null }), ordem), [projetos, valendo, ordem]);
  const visiveis = grupos.filter((g) => valendo.grupo === null || g === valendo.grupo).map((g) => ({ grupo: g, lista: achados.filter((p) => p.grupo === g) })).filter((g) => g.lista.length);
  const projetoAberto = aberto && projetos.find((p) => p.caminho === aberto.projeto);

  return (
    <ContextoDaLingua value={lingua}>
      <Recado value={avisar}>
        <div className="pagina">
          <Lateral
            filtros={valendo} aoFiltrar={mudarFiltros} total={achados.length} tags={tags} pastas={pastas} aoMudarPastas={listar}
            grupos={grupos.map((g) => ({ nome: g, quantos: achados.filter((p) => p.grupo === g).length }))}
            ordem={ordem} aoMudarOrdem={(o) => { setOrdem(o); void window.api.mudarOrdem(o); }}
            versao={inicio.versao} escolha={escolha} aoMudarIdioma={(i) => { setEscolha(i); void window.api.mudarIdioma(i); }}
          />
          <main>
            {!biblioteca && <p>{t.lendo}</p>}
            {biblioteca && !pastas.length && <div className="inicio"><h2>{t.boasVindas}</h2><p>{t.boasVindasTexto}</p><BotaoPastas aoMudar={listar} forte /></div>}
            {pastas.length > 0 && !projetos.length && <p>{t.semModelos}</p>}
            {projetos.length > 0 && !visiveis.length && <div><p>{t.nadaEncontrado}</p><button type="button" onClick={() => setFiltros(SEM_FILTROS)}>{t.limparFiltros}</button></div>}
            {visiveis.map(({ grupo, lista }) => (
              <Fragment key={grupo}>
                {valendo.grupo === null && grupos.length > 1 && <h2 className="assunto">{nomeDoGrupo(grupo)}</h2>}
                <div className="lista">{lista.map((p) => <CartaoProjeto key={p.caminho} projeto={p} aoAbrir={(versao, guia = false) => setAberto({ projeto: p.caminho, versao, guia })} aoEscolherTag={(x) => mudarFiltros({ tags: [x] })} />)}</div>
              </Fragment>
            ))}
          </main>
        </div>
        <Atualizador />
        {aberto && projetoAberto && <Janela3d key={aberto.projeto} projeto={projetoAberto} versao={aberto.versao} comGuia={aberto.guia} tags={tags.map((x) => x.nome)} aoTrocar={(versao) => setAberto({ ...aberto, versao })} aoFechar={fechar} aoMudar={listar} />}
        <div className={recado.ver ? 'recado ver' : 'recado'} role="status">{recado.texto}</div>
      </Recado>
    </ContextoDaLingua>
  );
}
