import { useLingua } from '../idioma';
import { Janela } from './Janela';

export function Ajuda({ aoFechar }: { aoFechar: () => void }) {
  const { t } = useLingua();
  return (
    <Janela titulo={t.ajuda} larga aoFechar={aoFechar}>
      <p>{t.ajudaInicio}</p>
      {t.guias.map((g, i) => (
        <details key={g.titulo} className="secao" name="ajuda" open={i === 0}>
          <summary>{g.titulo}</summary>
          <ol>{g.passos.map((p) => <li key={p}>{p}</li>)}</ol>
        </details>
      ))}
    </Janela>
  );
}
