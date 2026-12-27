import { type FormEvent, useState } from 'react';
import type { PastaDaBiblioteca } from '../../../shared/tipos';
import { nomeDaPasta } from '../filtros';
import { useLingua } from '../idioma';
import { usePedido } from '../recado';
import { Janela } from './Janela';

export function EditarPasta({ pasta, aoMudar, aoFechar }: { pasta: PastaDaBiblioteca; aoMudar: () => Promise<void>; aoFechar: () => void }) {
  const { t } = useLingua(), pedir = usePedido(), antes = nomeDaPasta(pasta), [nome, setNome] = useState(antes), [descricao, setDescricao] = useState(pasta.descricao);
  const salvar = (e: FormEvent): void => {
    e.preventDefault();
    pedir(async () => {
      await window.api.editarPasta(pasta.caminho, { nome: nome.trim() === antes ? undefined : nome, descricao });
      await aoMudar();
      aoFechar();
    });
  };
  return (
    <Janela titulo={t.editarPasta(antes)} aoFechar={aoFechar} firme>
      <form className="campos" onSubmit={salvar}>
        <label className="escolha">{t.nome}<input data-foco value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <label className="escolha">{t.descricao}<textarea rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)} /></label>
        <p>{t.editarPastaDica}</p>
        <div className="acoes fim"><button type="submit" className="forte">{t.salvar}</button></div>
      </form>
    </Janela>
  );
}
