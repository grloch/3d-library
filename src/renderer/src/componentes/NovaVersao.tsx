import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { Fonte, Projeto } from '../../../shared/tipos';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { CopiarOuRecortar, ListaDeFontes, SoltarFontes } from './Fontes';
import { Janela } from './Janela';
import { EscolherMarcas } from './Marcas';

interface Props {
  projeto: Projeto;
  soltos: File[];
  /** Recebe o caminho da versão criada. */
  aoCriar: (versao: string) => Promise<void>;
  aoFechar: () => void;
}

/** Tudo que for escolhido aqui vira uma versão só, com o próximo número. */
export function NovaVersao({ projeto, soltos, aoCriar, aoFechar }: Props) {
  const { t } = useLingua(), pedir = usePedido(), recebidos = useRef(false);
  const [fontes, setFontes] = useState<Fonte[]>([]), [nome, setNome] = useState(''), [resumo, setResumo] = useState('');
  const [atual, setAtual] = useState(true), [mover, setMover] = useState(false), [escolha, setEscolha] = useState({ remix: projeto.link !== '', marcas: [] as string[] }), [indo, setIndo] = useState(false), [erro, setErro] = useState('');

  const pegar = (pedido: Promise<Fonte[]>): void => pedir(async () => {
    setIndo(true);
    try {
      const novas = await pedido;
      setFontes((antes) => [...antes, ...novas.filter((f) => !antes.some((x) => x.id === f.id))]);
    } finally { setIndo(false); }
  });
  const receber = (arquivos: File[]): void => pegar(window.api.receberFontes(arquivos).then((f) => { setErro(f.length ? '' : t.nadaParaAdicionar); return f; }));
  useEffect(() => {
    if (recebidos.current || !soltos.length) return;
    recebidos.current = true;
    receber(soltos);
  });
  const criar = (e: FormEvent): void => {
    e.preventDefault();
    pedir(async () => {
      setIndo(true);
      try {
        const versao = await window.api.novaVersao(projeto.caminho, { fontes: fontes.map((f) => f.id), nome, resumo, atual, mover, ...escolha, semVersoes: projeto.versoes.every((v) => !v.pasta) });
        aoFechar();
        await aoCriar(versao);
        return t.versaoCriada;
      } finally { setIndo(false); }
    });
  };
  return (
    <Janela titulo={t.novaVersaoDe(projeto.nome)} larga firme aoFechar={aoFechar}>
      <SoltarFontes aoReceber={receber} aoPegar={pegar} />
      {erro && <p className="aviso" role="alert">{erro}</p>}
      <ListaDeFontes fontes={fontes} aoTirar={(id) => setFontes(fontes.filter((x) => x.id !== id))} />
      <form className="campos" onSubmit={criar}>
        <label className="escolha">{t.oQueMudou}<input value={nome} placeholder={t.oQueMudouExemplo} onChange={(e) => setNome(e.target.value)} /></label>
        <label className="escolha">{t.descricaoDaVersao}<textarea rows={2} value={resumo} placeholder={t.opcional} onChange={(e) => setResumo(e.target.value)} /></label>
        <label className="marcar"><input type="checkbox" checked={atual} onChange={(e) => setAtual(e.target.checked)} /><span>{t.marcarAtual}<small>{t.marcarAtualDica}</small></span></label>
        <EscolherMarcas {...escolha} aoMudar={setEscolha} />
        <CopiarOuRecortar mover={mover} aoMudar={setMover} />
        <div className="acoes fim"><button type="submit" className="forte" disabled={!fontes.length || indo}>{indo ? t.adicionando : t.novaVersao}</button></div>
      </form>
    </Janela>
  );
}
