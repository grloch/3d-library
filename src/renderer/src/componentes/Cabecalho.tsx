import { useLingua } from '../idioma';

/** A barra da própria janela, na linha dos botões de minimizar e fechar. Fica à vista até com outra janela aberta. */
export function Cabecalho() {
  const { t } = useLingua();
  return <div className="cabecalho"><h1>{t.app}</h1></div>;
}
