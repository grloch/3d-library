import { type ClipboardEvent, type ReactNode, useRef, useState } from 'react';
import { comUnidade, type CorDoFilamento, corPeloNome, type Efeito, efeitoPeloNome, EFEITOS, FABRICANTES, INFOS, juntarNomes, LIMITES, limparPedido, MATERIAIS, materialPelaLinha, type Paleta, pedidoCompleto, separarCores } from '../../../shared/amostra';
import { nomeDaPaleta } from '../filtros';
import { useLingua } from '../idioma';
import { Amostra } from './Amostra';
import { EscolherNome } from './EscolherNome';
import { BotaoIcone } from './Icone';
import { PerguntaDasCapas, useImpressao } from './Imprimir';
import { Janela } from './Janela';

const novaCor = (nome: string, linha: string): CorDoFilamento => ({ nome, sku: '', cor: corPeloNome(nome), efeito: efeitoPeloNome(nome, linha) });

interface Props { fabricantes: string[]; materiais: string[]; inicial: Paleta; nova: boolean; aoMudar: (p: Paleta) => void; aoExcluir: () => void; aoFechar: () => void }

/** Ver, editar e imprimir uma paleta. Tudo que é escrito fica guardado na hora. */
export function JanelaDaPaleta({ fabricantes, materiais, inicial, nova, aoMudar, aoExcluir, aoFechar }: Props) {
  const { t } = useLingua(), { imprimir, fazendo, aviso, limparAviso } = useImpressao(), lista = useRef<HTMLUListElement>(null);
  const [p, setP] = useState(inicial), [editando, setEditando] = useState(nova), [excluindo, setExcluindo] = useState(false);
  // As que ficam fora da impressão, pela posição na lista.
  const [fora, setFora] = useState<ReadonlySet<number>>(new Set()), [perguntando, setPerguntando] = useState(false);
  const cores = p.cores.filter((_, i) => !fora.has(i)), pedido = (comCores: boolean, capas: boolean) => limparPedido({ ...p, cores: comCores ? cores : [], capas });
  const nenhuma = fora.size === p.cores.length, todas = !nenhuma && fora.size === 0;

  const mudar = (parte: Partial<Paleta>): void => { const agora = { ...p, ...parte }; setP(agora); setFora(new Set()); limparAviso(); aoMudar(agora); };
  const mudarCor = (i: number, parte: Partial<CorDoFilamento>): void => mudar({ cores: p.cores.map((c, k) => (k === i ? { ...c, ...parte } : c)) });
  // Não mexe no que está escolhido para imprimir.
  const mudarFalta = (i: number): void => { const agora = { ...p, cores: p.cores.map((c, k) => (k === i ? { ...c, falta: !c.falta } : c)) }; setP(agora); aoMudar(agora); };
  // A cor e o acabamento acompanham os nomes até alguém escolher outros.
  const efeitoNovo = (c: CorDoFilamento, nome: string, linha: string): Efeito => (c.efeito === efeitoPeloNome(c.nome, p.linha) ? efeitoPeloNome(nome, linha) : c.efeito);
  const mudarNome = (i: number, nome: string): void => { const c = p.cores[i]; mudarCor(i, { nome, efeito: efeitoNovo(c, nome, p.linha), ...(c.cor === corPeloNome(c.nome) && { cor: corPeloNome(nome) }) }); };
  const maisUma = (): void => {
    if (p.cores.length >= LIMITES.cores) return;
    mudar({ cores: [...p.cores, novaCor('', p.linha)] });
    requestAnimationFrame(() => lista.current?.querySelector<HTMLInputElement>('li:last-child input:not([type=color])')?.focus());
  };
  const colar = (i: number, e: ClipboardEvent<HTMLInputElement>): void => {
    const nomes = separarCores(e.clipboardData.getData('text'));
    if (nomes.length < 2) return;
    e.preventDefault();
    mudar({ cores: [...p.cores.slice(0, i), ...(p.cores[i].nome.trim() ? [p.cores[i]] : []), ...nomes.map((x) => novaCor(x, p.linha)), ...p.cores.slice(i + 1)].slice(0, LIMITES.cores) });
  };
  const anotadas = INFOS.filter((i) => p.infos?.[i]?.trim());
  const alternar = (i: number): void => setFora((antes) => { const s = new Set(antes); if (!s.delete(i)) s.add(i); return s; });

  // Excluir fica embaixo: em cima, cairia no ponto em que o usuário acabou de clicar para abrir a paleta.
  const rodape = (conteudo: ReactNode) => (excluindo ? (
    <div className="espera" role="alert"><p>{t.confirmarExclusao}</p><div className="acoes">
      <button type="button" onClick={aoExcluir}>{t.excluirPaleta}</button>
      <button type="button" autoFocus onClick={() => setExcluindo(false)}>{t.cancelar}</button>
    </div></div>
  ) : <div className="escolhidas">{conteudo}{!(nova && editando) && <BotaoIcone icone="lixeira" titulo={t.excluirPaleta} aoClicar={() => setExcluindo(true)} />}</div>);

  return (
    <Janela titulo={nomeDaPaleta(p) || t.novaPaleta} larga firme botoes={!editando && <BotaoIcone icone="editar" titulo={t.editarPaleta} aoClicar={() => { setEditando(true); setExcluindo(false); setPerguntando(false); }} />} aoFechar={aoFechar}>
      {editando ? (
        <>
          <div className="duas">
            <label className="escolha">{t.marcaDoFilamento}
              <EscolherNome foco valor={p.marca} opcoes={juntarNomes(FABRICANTES, fabricantes)} vazio={t.escolherFabricante} nenhum={t.fabricanteNaoAchado} aoMudar={(marca) => mudar({ marca })} />
            </label>
            <label className="escolha">{t.material}
              <EscolherNome valor={p.material} opcoes={juntarNomes(MATERIAIS, materiais)} vazio={t.escolherMaterial} nenhum={t.fabricanteNaoAchado} aoMudar={(material) => mudar({ material })} />
            </label>
            <label className="escolha">{t.linhaDoFilamento}<input value={p.linha} maxLength={LIMITES.linha} placeholder="PLA Basic" onChange={(e) => mudar({ linha: e.target.value, ...(p.material === materialPelaLinha(p.linha) && { material: materialPelaLinha(e.target.value) }), cores: p.cores.map((c) => ({ ...c, efeito: efeitoNovo(c, c.nome, e.target.value) })) })} /></label>
          </div>
          <p>{t.faltaNaLista}</p>
          <p>{t.coresDica}</p>
          {p.cores.length > 0 && (
            <ul ref={lista} className="linhasDeCor">
              {p.cores.map((c, i) => (
                <li key={i}>
                  <input value={c.nome} maxLength={LIMITES.cor} placeholder={t.nomeDaCor} aria-label={`${t.nomeDaCor} ${i + 1}`} onPaste={(e) => colar(i, e)} onChange={(e) => mudarNome(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') maisUma(); }} />
                  <input value={c.sku} maxLength={LIMITES.sku} placeholder={t.skuOpcional} aria-label={`SKU ${i + 1}`} onChange={(e) => mudarCor(i, { sku: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') maisUma(); }} />
                  <select value={c.efeito} title={t.acabamento} aria-label={`${t.acabamento} ${i + 1}`} onChange={(e) => mudarCor(i, { efeito: e.target.value as Efeito })}>{EFEITOS.map((x) => <option key={x} value={x}>{t.efeitos[x]}</option>)}</select>
                  <label className="trocaCor" title={t.mudarCor}><Amostra de={c} /><input type="color" value={c.cor} aria-label={`${t.mudarCor} ${i + 1}`} onChange={(e) => mudarCor(i, { cor: e.target.value })} /></label>
                  <BotaoIcone icone="fechar" titulo={t.tirarCor(i + 1)} aoClicar={() => mudar({ cores: p.cores.filter((_, k) => k !== i) })} />
                </li>
              ))}
            </ul>
          )}
          <div className="acoes"><button type="button" disabled={p.cores.length >= LIMITES.cores} onClick={maisUma}>{t.maisUmaCor}</button></div>
          <h3>{t.comoImprimir}</h3>
          <div className="duas">
            {INFOS.map((i) => <label key={i} className="escolha">{t.infosDaPaleta[i]}<input value={p.infos?.[i] ?? ''} maxLength={LIMITES.info} placeholder={t.exemplosDeInfo[i]} onChange={(e) => mudar({ infos: { ...p.infos, [i]: e.target.value } })} /></label>)}
          </div>
          <label className="escolha">{t.observacoes}<textarea rows={4} value={p.observacoes ?? ''} maxLength={LIMITES.observacoes} placeholder={t.observacoesDica} onChange={(e) => mudar({ observacoes: e.target.value })} /></label>
          {rodape(<button type="button" className="forte" onClick={() => { setEditando(false); setExcluindo(false); }}>{t.pronto}</button>)}
        </>
      ) : (
        <>
          <p>{t.escolherCores}</p>
          <div className="escolhidas">
            <strong role="status">{nenhuma ? t.nadaMarcado : todas ? t.todasAsCores : t.quantasCores(cores.length)}</strong>
            <div className="icones">
              <BotaoIcone icone="marcarTudo" titulo={t.marcarTudo} desligado={fora.size === 0} aoClicar={() => setFora(new Set())} />
              <BotaoIcone icone="desmarcarTudo" titulo={t.desmarcarTudo} desligado={nenhuma} aoClicar={() => setFora(new Set(p.cores.keys()))} />
              <BotaoIcone icone="fila" classe="forte" titulo={t.abrirNoFatiadorSimples} desligado={fazendo || !pedidoCompleto(pedido(false, true))} girando={fazendo} aoClicar={() => setPerguntando(true)} />
            </div>
          </div>
          {perguntando && <PerguntaDasCapas temCores={pedido(true, false).cores.length > 0} aoEscolher={(comCores, capas) => imprimir([pedido(comCores, capas)])} aoFechar={() => setPerguntando(false)} />}
          <div className="amostras">
            {p.cores.map((c, i) => (
              <div key={i}>
                <button type="button" className="cor" aria-pressed={!fora.has(i)} onClick={() => alternar(i)}><Amostra de={c} />{c.nome || t.semNome}{c.efeito !== 'normal' && <small>{t.efeitos[c.efeito]}</small>}{c.sku && <small>{c.sku}</small>}{c.falta && <small className="falta">{t.emFalta}</small>}</button>
                <BotaoIcone icone="carrinho" titulo={c.falta ? t.tirarDaFalta(c.nome) : t.porEmFalta(c.nome)} ligado={!!c.falta} aoClicar={() => mudarFalta(i)} />
              </div>
            ))}
          </div>
          {aviso && <p className="aviso" role="alert">{aviso}</p>}
          {anotadas.length > 0 && <><h3>{t.comoImprimir}</h3><dl className="infos">{anotadas.map((i) => <div key={i}><dt>{t.infosDaPaleta[i]}</dt><dd>{comUnidade(i, p.infos?.[i] ?? '')}</dd></div>)}</dl></>}
          {p.observacoes?.trim() && <><h3>{t.observacoes}</h3><p className="observacoes">{p.observacoes}</p></>}
          {rodape(<p>{t.conferirFilamento} {t.umArquivoSo}</p>)}
        </>
      )}
    </Janela>
  );
}
