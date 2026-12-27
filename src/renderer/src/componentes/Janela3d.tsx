import { useEffect, useRef, useState } from 'react';
import type { Projeto } from '../../../shared/tipos';
import { emOrdem } from '../filtros';
import { useLingua } from '../idioma';
import { carregar } from '../modelo/carregar';
import type { Peca } from '../modelo/tipos';
import { usePedido } from '../recado';
import { EditorDeTags } from './EditorDeTags';
import { ListaArquivos } from './ListaArquivos';
import { Palco } from './Palco';

interface Props {
  projeto: Projeto;
  versao: string;
  tags: string[];
  aoTrocar: (versao: string) => void;
  aoFechar: () => void;
  aoMudar: () => Promise<void>;
}

export function Janela3d({ projeto, versao, tags, aoTrocar, aoFechar, aoMudar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null), pedir = usePedido(), { t, medidas } = useLingua();
  const [escolhido, setEscolhido] = useState<string | null>(null), [peca, setPeca] = useState<Peca | null>(null), [estado, setEstado] = useState<'lendo' | 'pronto' | 'falhou'>('lendo');
  const v = projeto.versoes.find((x) => x.caminho === versao), modelos = v?.arquivos.filter((a) => a.tipo === 'modelo') ?? [];
  const arquivo = modelos.find((a) => a.caminho === escolhido) ?? modelos.find((a) => a.caminho === v?.capa);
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

  if (!v) return null;
  const aviso = !caminho ? t.semModelo : estado === 'lendo' ? t.carregando : estado === 'falhou' ? t.modeloFalhou : '';
  return (
    <dialog ref={dialogo} aria-labelledby="titulo3d" onClose={aoFechar} onClick={(e) => { if (e.target === dialogo.current) dialogo.current.close(); }}>
      <div className="barra">
        <div>
          <h2 id="titulo3d">{projeto.nome}</h2>
          <p>{arquivo && peca ? `${arquivo.nome}, ${medidas(peca.medidas)}` : v.pasta || t.arquivos}</p>
        </div>
        <div className="trocar">
          {projeto.versoes.length > 1 && emOrdem(projeto.versoes).map((x) => (
            <button key={x.caminho} type="button" title={x.pasta || t.arquivos} aria-pressed={x === v} onClick={() => { setEscolhido(null); aoTrocar(x.caminho); }}>{x.pasta.split(/[\s-]/)[0] || t.arquivos}</button>
          ))}
        </div>
        <button type="button" onClick={() => dialogo.current?.close()}>{t.fechar}</button>
      </div>
      <div className="dentro">
        <Palco peca={peca} aviso={aviso} chave={caminho} />
        <aside>
          {v.resumo && <p>{v.resumo}</p>}
          {arquivo && <EditorDeTags key={arquivo.caminho} arquivo={arquivo} conhecidas={tags} aoMudar={aoMudar} />}
          <div className="arquivos3d">
            <ListaArquivos arquivos={v.arquivos} atual={caminho} aoAbrir={setEscolhido} />
            <div className="acoes">
              {arquivo && <button type="button" title={t.abrirNoFatiadorDica} onClick={() => pedir(() => window.api.abrirModelo(arquivo.caminho))}>{t.abrirNoFatiador}</button>}
              <button type="button" className="forte" onClick={() => pedir(() => window.api.abrirPasta(v.caminho))}>{t.abrirPasta}</button>
              <button type="button" onClick={() => pedir(async () => { await window.api.copiarCaminho(v.caminho); return t.copiado(v.caminho); })}>{t.copiarCaminho}</button>
            </div>
          </div>
          <p className="dica">{t.dica}</p>
        </aside>
      </div>
    </dialog>
  );
}
