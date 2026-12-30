import { useState } from 'react';
import { emFalta, limparPedido, linhaCompleta, type Paleta, pedidoCompleto } from '../../../shared/amostra';
import { buscaDePaletas, filtrarPaletas, type FiltrosDePaletas, nomeDaPaleta } from '../filtros';
import { useLingua } from '../idioma';
import { Amostra } from './Amostra';
import { BotaoIcone } from './Icone';
import { PerguntaDasCapas, useImpressao } from './Imprimir';
import { JanelaDaPaleta } from './JanelaDaPaleta';

/** Tela com as cores de cada marca e linha de filamento. */
export function Paletas({ paletas, fabricantes, materiais, filtros, aoMudar }: { paletas: Paleta[]; fabricantes: string[]; materiais: string[]; filtros: FiltrosDePaletas; aoMudar: (p: Paleta[]) => void }) {
  const { t } = useLingua(), [aberta, setAberta] = useState<string | null>(null), soFalta = filtros.falta, visiveis = filtrarPaletas(paletas, filtros), achada = buscaDePaletas(filtros);
  const faltam = soFalta ? emFalta(visiveis) : [], algumaFalta = paletas.some((p) => p.cores.some((c) => c.falta));
  const chegou = (id: string, onde: number): void => aoMudar(paletas.map((p) => (p.id === id ? { ...p, cores: p.cores.map((c, i) => (i === onde ? { ...c, falta: false } : c)) } : p)));
  const paleta = paletas.find((p) => p.id === aberta), fechar = (): void => setAberta(null);
  // Só valem as que estão à vista, para nada ir à impressão sem o usuário ver.
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string>>(new Set()), [perguntando, setPerguntando] = useState(false), { imprimir, fazendo, aviso } = useImpressao();
  const podeImprimir = (p: Paleta): boolean => pedidoCompleto(limparPedido({ ...p, capas: true })), possiveis = visiveis.filter(podeImprimir), vao = possiveis.filter((p) => escolhidas.has(p.id)), quantasCores = vao.reduce((n, p) => n + p.cores.length, 0);
  const alternar = (id: string): void => setEscolhidas((antes) => { const s = new Set(antes); if (!s.delete(id)) s.add(id); return s; });
  // Uma linha sem cores só entra se as capas forem.
  const pedidos = (comCores: boolean, capas: boolean) => vao.map((p) => limparPedido({ ...p, cores: comCores ? p.cores : [], capas })).filter(pedidoCompleto);
  const nome = (p: Paleta): string => nomeDaPaleta(p) || t.semNome;
  return (
    <div className="grupo">
      <div className="assunto"><h2>{soFalta ? t.emFalta : t.paletas}</h2><BotaoIcone icone="mais" classe="forte" titulo={t.novaPaleta} aoClicar={() => setAberta(crypto.randomUUID())} /></div>
      <p className="descricao">{!soFalta ? t.paletasExplicacao : algumaFalta ? t.emFaltaExplicacao : t.nadaEmFalta}</p>
      {(soFalta ? algumaFalta && !faltam.length : paletas.length > 0 && !visiveis.length) && <p>{t.nadaEncontrado}</p>}
      {!soFalta && possiveis.length > 0 && (
        <div className="escolhidas">
          {vao.length ? <strong role="status">{t.quantasLinhas(vao.length)} · {t.quantasCores(quantasCores)}</strong> : <span role="status">{t.marqueAsLinhas}</span>}
          <div className="icones">
            <BotaoIcone icone="marcarTudo" titulo={t.marcarLinhas} desligado={vao.length === possiveis.length} aoClicar={() => setEscolhidas(new Set([...escolhidas, ...possiveis.map((p) => p.id)]))} />
            <BotaoIcone icone="desmarcarTudo" titulo={t.desmarcarLinhas} desligado={!vao.length} aoClicar={() => setEscolhidas(new Set())} />
            <BotaoIcone icone="fila" classe="forte" titulo={t.abrirNoFatiadorSimples} desligado={fazendo || !vao.length} girando={fazendo} aoClicar={() => setPerguntando(true)} />
          </div>
        </div>
      )}
      {!soFalta && aviso && <p className="aviso" role="alert">{aviso}</p>}
      {perguntando && <PerguntaDasCapas temCores={quantasCores > 0} aoEscolher={(comCores, capas) => imprimir(pedidos(comCores, capas))} aoFechar={() => setPerguntando(false)} />}
      {soFalta ? faltam.map((m) => (
        <section key={m.marca} className="emFalta">
          <h3>{m.marca || t.semNome}</h3>
          {m.linhas.map((l) => (
            <div key={l.id}>
              <h4>{l.linha || t.semNome}</h4>
              <ul>{l.cores.map((c) => (
                <li key={c.onde}><Amostra de={c} /><p>{c.nome}{(c.sku || c.efeito !== 'normal') && <small>{[c.efeito !== 'normal' && t.efeitos[c.efeito], c.sku].filter(Boolean).join(' · ')}</small>}</p><button type="button" aria-label={t.tirarDaFalta(c.nome)} onClick={() => chegou(l.id, c.onde)}>{t.jaTenho}</button></li>
              ))}</ul>
            </div>
          ))}
        </section>
      )) : <div className="paletas">
        {visiveis.map((p) => (
          <div key={p.id} className={escolhidas.has(p.id) ? 'escolhida' : ''}>
            <button type="button" className="paleta" aria-label={nome(p)} onClick={() => setAberta(p.id)}>
              <strong>{p.marca || t.semNome}</strong>
              <small>{[linhaCompleta(p), t.quantasCores(p.cores.length), p.cores.some((c) => c.falta) && t.quantasEmFalta(p.cores.filter((c) => c.falta).length)].filter(Boolean).join(' · ')}</small>
              <span className="faixa">{p.cores.map((c, i) => <Amostra key={i} titulo={c.nome} de={c} apagada={!achada(p, c)} />)}</span>
            </button>
            {podeImprimir(p) && <input type="checkbox" title={t.marcarParaImprimir} aria-label={`${t.marcarParaImprimir}: ${nome(p)}`} checked={escolhidas.has(p.id)} onChange={() => alternar(p.id)} />}
          </div>
        ))}
      </div>}
      {aberta && (
        <JanelaDaPaleta
          key={aberta} fabricantes={fabricantes} materiais={materiais} inicial={paleta ?? { id: aberta, marca: '', material: '', linha: '', cores: [] }} nova={!paleta}
          aoMudar={(p) => aoMudar([...paletas.filter((x) => x.id !== p.id), p])}
          aoExcluir={() => { aoMudar(paletas.filter((x) => x.id !== aberta)); fechar(); }} aoFechar={fechar}
        />
      )}
    </div>
  );
}
