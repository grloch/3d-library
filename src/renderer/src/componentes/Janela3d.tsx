import { useEffect, useMemo, useRef, useState } from 'react';
import { ehDaMontagem, ehLink } from '../../../shared/nomes';
import type { EdicaoDeProjeto, PastaDaBiblioteca, Projeto } from '../../../shared/tipos';
import { acharManual, emOrdem, nomeCurto } from '../filtros';
import { type Cena, guiaDe, montadoDe } from '../guia/guia';
import { useLingua } from '../idioma';
import { carregar } from '../modelo/carregar';
import type { Peca } from '../modelo/tipos';
import { usePedido } from '../recado';
import { JanelaMover } from './Destino';
import { Editavel } from './Editavel';
import { EditarVersao } from './EditarVersao';
import { BotaoIcone, Icone } from './Icone';
import { JanelaDeTags } from './JanelaDeTags';
import { ListaArquivos } from './ListaArquivos';
import { Selos } from './Marcas';
import { NovaVersao } from './NovaVersao';
import { PainelDoGuia } from './PainelDoGuia';
import { Palco } from './Palco';

/** Quanto cada peça fica na tela na apresentação. */
const TROCA_MS = 4000;

interface Props {
  projeto: Projeto;
  versao: string;
  /** Abre já no guia de montagem. */
  comGuia: boolean;
  tags: string[];
  arvore: PastaDaBiblioteca[];
  fila: string[];
  aoAlternarFila: (versao: string) => void;
  aoTrocar: (versao: string) => void;
  aoFechar: () => void;
  aoMudar: () => Promise<void>;
}

export function Janela3d({ projeto, versao, comGuia, tags, arvore, fila, aoAlternarFila, aoTrocar, aoFechar, aoMudar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null), pedir = usePedido(), { t, medidas } = useLingua();
  const [tocando, setTocando] = useState(false), [aberta, setAberta] = useState<'tags' | 'mover' | 'versao' | null>(null), [soltos, setSoltos] = useState<File[] | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null), [peca, setPeca] = useState<Peca | null>(null), [estado, setEstado] = useState<'lendo' | 'pronto' | 'falhou'>('lendo');
  const v = projeto.versoes.find((x) => x.caminho === versao), modelos = v?.arquivos.filter((a) => a.tipo === 'modelo') ?? [];
  const [guiaAberto, setGuiaAberto] = useState<string | null>(() => (comGuia && v ? guiaDe(v.arquivos)?.caminho ?? null : null)), [cena, setCena] = useState<Cena | null>(null);
  const guia = v?.arquivos.find((a) => a.caminho === guiaAberto), montagem = v && guiaDe(v.arquivos);
  const arquivo = (guia && guia === montagem ? montadoDe(modelos) : undefined) ?? modelos.find((a) => a.caminho === escolhido) ?? modelos.find((a) => a.caminho === v?.capa);
  const caminho = arquivo?.caminho ?? '', modificado = arquivo?.modificado ?? 0;

  useEffect(() => { const d = dialogo.current; if (d && !d.open) d.showModal(); }, []);
  // A versão aberta pode sumir se a pasta mudar no disco.
  useEffect(() => { if (!v) aoFechar(); }, [v, aoFechar]);
  useEffect(() => {
    let vale = true;
    setPeca(null);
    setEstado('lendo');
    if (caminho) carregar(caminho, modificado).then((p) => { if (vale) { setPeca(p); setEstado('pronto'); } }, () => { if (vale) setEstado('falhou'); });
    return () => { vale = false; };
  }, [caminho, modificado]);

  // Tudo que dá para clicar, na ordem dos botões: as peças de uma versão e depois as da próxima.
  const roteiro = useMemo(() => emOrdem(projeto.versoes).flatMap((x) => x.arquivos.filter((a) => a.tipo === 'modelo' && (!ehDaMontagem(a.nome) || a.caminho === x.capa)).map((a) => ({ versao: x.caminho, modelo: a.caminho }))), [projeto]);
  const passear = tocando && !guia && roteiro.length > 1;
  useEffect(() => {
    if (!passear || estado === 'lendo') return;
    const relogio = setTimeout(() => {
      const proximo = roteiro[(roteiro.findIndex((x) => x.modelo === caminho) + 1) % roteiro.length];
      setEscolhido(proximo.modelo);
      if (proximo.versao !== versao) aoTrocar(proximo.versao);
    }, TROCA_MS);
    return () => clearTimeout(relogio);
  }, [passear, estado, roteiro, caminho, versao, aoTrocar]);

  if (!v) return null;
  // O modelo montado só serve para ver. O fatiador recebe o arquivo de imprimir.
  const paraImprimir = arquivo && ehDaMontagem(arquivo.nome) ? modelos.find((a) => !ehDaMontagem(a.nome)) ?? arquivo : arquivo;
  const achado = acharManual(projeto, v), parado = projeto.dadosComErro;
  const salvar = async (edicao: EdicaoDeProjeto): Promise<void> => { await window.api.editarProjeto(projeto.caminho, edicao); await aoMudar(); };
  const aviso = !caminho ? t.semModelo : estado === 'lendo' ? t.carregando : estado === 'falhou' ? t.modeloFalhou : '';
  const irPara = (caminhoDaVersao: string): void => { setEscolhido(null); setGuiaAberto(null); aoTrocar(caminhoDaVersao); };
  return (
    <>
      <dialog onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const arquivos = [...e.dataTransfer.files]; if (arquivos.length && !parado) setSoltos(arquivos); }} ref={dialogo} className={guia ? 'modelo comGuia' : 'modelo'} aria-labelledby="titulo3d" onClose={(e) => { if (e.target === e.currentTarget) aoFechar(); }} onClick={(e) => { if (e.target === dialogo.current) dialogo.current.close(); }}>
        <div className="barra">
          <div className="titulo">
            <h2 id="titulo3d"><Editavel valor={projeto.nome} rotulo={t.nome} vazio="" travado={parado} aoSalvar={(nome) => salvar({ nome })} /></h2>
            <p>{arquivo && peca ? `${ehDaMontagem(arquivo.nome) ? t.pecaMontada : arquivo.nome}, ${medidas(peca.medidas)}` : v.pasta || t.arquivos}</p>
          </div>
          <div className="trocar">
            {projeto.versoes.length > 1 && emOrdem(projeto.versoes).map((x) => (
              <button key={x.caminho} type="button" className={x.remix ? 'remix' : ''} title={[x.pasta || t.arquivos, x.remix ? t.remix : ''].filter(Boolean).join(', ')} aria-pressed={x === v} onClick={() => irPara(x.caminho)}>{nomeCurto(x) || t.arquivos}</button>
            ))}
            {!parado && <BotaoIcone icone="mais" titulo={t.novaVersao} aoClicar={() => setSoltos([])} />}
          </div>
          <div className="icones">
            {roteiro.length > 1 && !guia && <BotaoIcone icone={tocando ? 'pausar' : 'tocar'} titulo={tocando ? t.pararApresentacao : t.apresentar} ligado={tocando} aoClicar={() => setTocando(!tocando)} />}
            <BotaoIcone icone="fechar" titulo={t.fechar} aoClicar={() => dialogo.current?.close()} />
          </div>
        </div>
        <div className="dentro">
          {!guia && <aside className="esquerda">
            <h3>{t.sobreAPeca}</h3>
            {parado && <p className="aviso">{t.dadosComErro}</p>}
            <Editavel key={projeto.caminho} longo valor={projeto.descricao} rotulo={t.descricaoDaPeca} vazio={t.semDescricao} travado={parado} aoSalvar={(descricao) => salvar({ descricao })} />
            {projeto.nota && <p className="nota">{projeto.nota}</p>}
            <h3>{t.linkDoOriginal}</h3>
            <Editavel valor={projeto.link} rotulo={t.linkDoOriginal} vazio={t.semLink} travado={parado} aoSalvar={async (link) => { if (link && !ehLink(link)) return t.linkInvalido; await salvar({ link }); }}>
              <button type="button" className="peca" title={projeto.link} onClick={() => pedir(() => window.api.abrirLink(projeto.link))}>{t.verOriginal}</button>
            </Editavel>
            <div className="acoes pe">
              <button type="button" className="comIcone" onClick={() => setAberta('mover')}><Icone nome="mover" />{t.moverDePasta}</button>
            </div>
          </aside>}
          <Palco peca={peca} aviso={aviso} chave={caminho} cena={guia ? cena : null} />
          {guia ? <PainelDoGuia key={guia.caminho} caminho={guia.caminho} modificado={guia.modificado} aoMudarCena={setCena} aoFechar={() => setGuiaAberto(null)} /> : <aside>
            <div className="acoes">
              {montagem && <button type="button" className="forte comIcone" onClick={() => setGuiaAberto(montagem.caminho)}><Icone nome="montar" />{t.comoMontar}</button>}
              {achado && <button type="button" className="comIcone" onClick={() => pedir(() => window.api.abrirDocumento(achado.manual.caminho))}><Icone nome="manual" />{t.manual}{achado.versao !== v && ` (${nomeCurto(achado.versao)})`}</button>}
              <button type="button" className="comIcone" aria-pressed={fila.includes(v.caminho)} onClick={() => aoAlternarFila(v.caminho)}><Icone nome="fila" />{fila.includes(v.caminho) ? t.naFila : t.porNaFila}</button>
            </div>
            <div className="tituloDosArquivos">
              <h3 className="comSelos">{v.pasta ? nomeCurto(v) : t.estaVersao}<Selos versao={v} /></h3>
              {!parado && <BotaoIcone icone="editar" titulo={t.editarVersao} classe="discreto" aoClicar={() => setAberta('versao')} />}
            </div>
            <Editavel key={v.caminho} longo semLapis valor={v.resumo} rotulo={t.descricaoDaVersao} vazio={t.semDescricao} travado={parado} aoSalvar={(resumo) => salvar({ versao: { pasta: v.pasta, resumo } })} />
            {arquivo && <div className="tags">
              {arquivo.tags.map((x) => <span key={x} className="tag">{x}</span>)}
              <BotaoIcone icone="tag" titulo={t.escolherTags} aoClicar={() => setAberta('tags')} />
            </div>}
            <div className="tituloDosArquivos">
              <h3>{t.arquivos}</h3>
              <div className="icones">
                {paraImprimir && <BotaoIcone icone="fatiador" titulo={t.abrirNoFatiador(paraImprimir.nome)} aoClicar={() => pedir(() => window.api.abrirModelo(paraImprimir.caminho))} />}
                <BotaoIcone icone="pasta" titulo={t.abrirPasta} aoClicar={() => pedir(() => window.api.abrirPasta(v.caminho))} />
                <BotaoIcone icone="copiar" titulo={t.copiarCaminho} aoClicar={() => pedir(async () => { await window.api.copiarCaminho(v.caminho); return t.copiado(v.caminho); })} />
              </div>
            </div>
            <ListaArquivos arquivos={v.arquivos} atual={caminho} aoAbrir={(x) => { setTocando(false); setEscolhido(x); }} aoAbrirGuia={setGuiaAberto} />
            <p className="dica">{t.dica}</p>
          </aside>}
        </div>
      </dialog>
      {aberta === 'tags' && arquivo && <JanelaDeTags arquivo={arquivo} conhecidas={tags} aoMudar={aoMudar} aoFechar={() => setAberta(null)} />}
      {aberta === 'versao' && <EditarVersao versao={v} aoSalvar={salvar} aoFechar={() => setAberta(null)} />}
      {soltos && <NovaVersao projeto={projeto} soltos={soltos} aoCriar={async (nova) => { await aoMudar(); irPara(nova); }} aoFechar={() => setSoltos(null)} />}
      {aberta === 'mover' && <JanelaMover projeto={projeto} arvore={arvore} aoMover={async () => { aoFechar(); await aoMudar(); }} aoFechar={() => setAberta(null)} />}
    </>
  );
}
