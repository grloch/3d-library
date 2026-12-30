import { juntarNomes, linhaCompleta, type Paleta } from '../../../shared/amostra';
import { buscaDePaletas, filtrarPaletas, type FiltrosDePaletas, mesmoNome } from '../filtros';
import { useLingua } from '../idioma';
import { Secao } from './Secao';

interface Props { paletas: Paleta[]; filtros: FiltrosDePaletas; aoFiltrar: (f: FiltrosDePaletas) => void }

/** Todas, as que estão em falta e cada fabricante com as linhas dele. */
export function MenuDasPaletas({ paletas, filtros, aoFiltrar }: Props) {
  const { t } = useLingua(), { falta, marca, material, linha } = filtros, soBusca = { ...filtros, marca: null, material: null, linha: null }, achada = buscaDePaletas(filtros), livre = marca === null && material === null && linha === null;
  const achadas = filtrarPaletas(paletas, soBusca), emFalta = filtrarPaletas(paletas, { ...soBusca, falta: true });
  const cores = (lista: Paleta[]): number => lista.reduce((n, p) => n + p.cores.filter((c) => c.falta).length, 0);
  // Na lista do que falta, o número é o de cores. Nas paletas, o de linhas.
  const quantos = (lista: Paleta[]): number => (falta ? cores(lista) : lista.length);
  const marcas = paletas.filter((p, i) => paletas.findIndex((x) => mesmoNome(x.marca, p.marca)) === i).map((p) => ({ nome: p.marca, linhas: paletas.filter((x) => mesmoNome(x.marca, p.marca)) }));
  const materiais = juntarNomes(paletas.map((p) => p.material));
  const dela = (nome: string): Paleta[] => achadas.filter((p) => mesmoNome(p.marca, nome));
  return (
    <>
      <nav aria-label={t.paletas}>
        <div><button type="button" aria-pressed={!falta && livre} onClick={() => aoFiltrar({ ...soBusca, falta: false })}>{t.todasAsPaletas}<span>{filtrarPaletas(paletas, { ...soBusca, falta: false }).length}</span></button></div>
        <div><button type="button" aria-pressed={falta} onClick={() => aoFiltrar({ ...filtros, falta: !falta })}>{t.emFalta}<span>{cores(emFalta)}</span></button></div>
      </nav>
      {materiais.length > 0 && (
        <Secao id="materiais" titulo={t.materiais}>
          <nav aria-label={t.materiais}>
            {materiais.map((nome) => {
              const este = material !== null && mesmoNome(material, nome);
              return <div key={nome}><button type="button" aria-pressed={este} onClick={() => aoFiltrar({ ...filtros, linha: null, material: este ? null : nome })}>{nome}<span>{quantos(achadas.filter((p) => mesmoNome(p.material, nome)))}</span></button></div>;
            })}
          </nav>
        </Secao>
      )}
      {marcas.length > 0 && (
        <Secao id="fabricantes" titulo={t.fabricantes}>
          <nav aria-label={t.fabricantes}>
            {marcas.map(({ nome, linhas }) => [
              <div key={nome}><button type="button" aria-pressed={linha === null && marca !== null && mesmoNome(marca, nome)} onClick={() => aoFiltrar({ ...filtros, linha: null, marca: linha === null && marca !== null && mesmoNome(marca, nome) ? null : nome })}>{nome || t.semNome}<span>{quantos(dela(nome))}</span></button></div>,
              ...linhas.map((p) => (
                <div key={p.id} style={{ paddingLeft: 14 }}><button type="button" aria-pressed={linha === p.id} onClick={() => aoFiltrar({ ...filtros, marca: null, material: null, linha: linha === p.id ? null : p.id })}>{linhaCompleta(p) || t.semNome}<span>{falta ? cores(achadas.filter((x) => x.id === p.id)) : p.cores.filter((c) => achada(p, c)).length}</span></button></div>
              )),
            ])}
          </nav>
        </Secao>
      )}
    </>
  );
}
