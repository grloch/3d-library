import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { type PedidoDeAmostra, porMaterial } from '../shared/amostra';
import type { Fonte, Malha } from './letras';

/**
 * Preenche o molde `modelos/amostra-filamento.3mf`, um projeto do Bambu Studio.
 * As peças são achadas pelo nome das partes de texto, então o molde pode mudar de forma sem mexer aqui.
 */
type Campo = 'marca' | 'linha' | 'cor' | 'material' | 'sku';
const CAMPOS: readonly (readonly [Campo, RegExp])[] = [['marca', /\b(?:BRAND|MARCA)\b/i], ['linha', /\b(?:LINE|LINHA)\b/i], ['cor', /\b(?:color name|nome da cor)\b/i], ['material', /\bmaterial\b/i], ['sku', /\bSKU\b/i]];
/** O texto começa no tamanho que está no molde e encolhe até caber. Medidas em milímetros, ao longo da peça. */
const LARGURA: Readonly<Record<Campo, number>> = { marca: 38, linha: 38, cor: 40, material: 40, sku: 40 };
/** Abaixo do primeiro tamanho, o nome da cor passa para duas linhas. */
const DUAS_LINHAS = { abaixoDe: 4.8, tamanho: 4.8 } as const;

const PRINCIPAL = '3D/3dmodel.model';
const LIGACOES = '3D/_rels/3dmodel.model.rels';
const AJUSTES = 'Metadata/model_settings.config';
const PROJETO = 'Metadata/project_settings.config';
/** Distância entre uma mesa e a próxima, em tamanhos de mesa. É a do Bambu Studio. */
const PASSO = 1.2;
const TIPO = 'http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel';

interface Parte { id: string; xml: string; campo: Campo | undefined; componente: string; malha: string }
interface Objeto { id: string; cabeca: string; partes: Parte[]; ferramenta: string; onde: number[]; mesa: number }
interface Mesa { xml: string; nome: string; objetos: string[] }

const escapar = (t: string): string => t.replace(/[&<>"\n]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\n': '&#10;' })[c]!);
const atributo = (xml: string, nome: string): string => new RegExp(`\\s${nome}="([^"]*)"`).exec(xml)?.[1] ?? '';
const chave = (xml: string, nome: string): string => new RegExp(`<metadata key="${nome}" value="([^"]*)"`).exec(xml)?.[1] ?? '';
const trocarAtributo = (xml: string, nome: string, valor: string): string => xml.replace(new RegExp(`(\\s${nome}=")[^"]*"`), (_, a: string) => `${a}${valor}"`);
const trocarChave = (xml: string, nome: string, valor: string): string => xml.replace(new RegExp(`(<metadata key="${nome}" value=")[^"]*"`), (_, a: string) => `${a}${valor}"`);
const arredondar = (n: number): string => String(Number(n.toFixed(4)));

function abrirMolde(bytes: Uint8Array) {
  const arquivos = unzipSync(bytes), ler = (nome: string): string => {
    if (!arquivos[nome]) throw new Error(`O molde da amostra não tem ${nome}.`);
    return strFromU8(arquivos[nome]);
  };
  const principal = ler(PRINCIPAL), ajustes = ler(AJUSTES), projeto = JSON.parse(ler(PROJETO)) as { printable_area?: string[] };
  const area = (projeto.printable_area ?? []).map((p) => p.split('x').map(Number)), lados = [0, 1].map((e) => Math.max(...area.map((p) => p[e])) - Math.min(...area.map((p) => p[e])));
  const mesas = [...ajustes.matchAll(/<plate>[\s\S]*?<\/plate>/g)].map(([xml]): Mesa => ({ xml, nome: chave(xml, 'plater_name'), objetos: [...xml.matchAll(/<metadata key="object_id" value="([^"]*)"/g)].map((m) => m[1]) }));
  const itens = new Map([...principal.matchAll(/<item\s[^>]*>/g)].map(([x]) => [atributo(x, 'objectid'), atributo(x, 'transform').trim().split(/\s+/).map(Number)]));
  const corpos = new Map([...principal.matchAll(/<object\s[^>]*>[\s\S]*?<\/object>/g)].map(([x]) => [atributo(x, 'id'), [...x.matchAll(/<component\s[^>]*>/g)].map(([c]) => c)]));
  const colunas = Math.ceil(Math.sqrt(mesas.length));

  const objetos = [...ajustes.matchAll(/<object id="([^"]*)">([\s\S]*?)<\/object>/g)].flatMap(([, id, dentro]): Objeto[] => {
    const mesa = mesas.findIndex((m) => m.objetos.includes(id)), onde = itens.get(id);
    if (mesa < 0 || onde?.length !== 12) return [];
    const partes = [...dentro.matchAll(/<part\s[\s\S]*?<\/part>/g)].map(([xml]): Parte => {
      const parte = atributo(xml, 'id'), componente = corpos.get(id)?.find((c) => atributo(c, 'objectid') === parte), nome = chave(xml, 'name');
      if (!componente) throw new Error(`O molde da amostra está sem a peça ${parte}.`);
      const malha = new RegExp(`<object\\s[^>]*\\bid="${parte}"[^>]*>\\s*(<mesh>[\\s\\S]*?</mesh>)`).exec(ler(atributo(componente, 'p:path').replace(/^\//, '')))?.[1];
      if (!malha) throw new Error(`O molde da amostra está sem o desenho da peça ${parte}.`);
      return { id: parte, xml, componente, malha, campo: xml.includes('<text_info') ? CAMPOS.find(([, r]) => r.test(nome))?.[0] : undefined };
    });
    const canto = [(mesa % colunas) * lados[0] * PASSO, -Math.floor(mesa / colunas) * lados[1] * PASSO];
    return [{ id, cabeca: dentro.split(/<part\s/)[0].replace(/\s*<metadata face_count="[^"]*"\/>/, ''), partes, ferramenta: chave(dentro, 'extruder'), mesa, onde: onde.map((x, i) => (i === 9 ? x - canto[0] : i === 10 ? x - canto[1] : x)) }];
  });
  const temCor = (o: Objeto): boolean => o.partes.some((p) => p.campo === 'cor'), lugares = objetos.filter(temCor), capas = objetos.filter((o) => !temCor(o));
  const campos = new Set([...capas, ...lugares.slice(0, 1)].flatMap((o) => o.partes.map((p) => p.campo)));
  const falta = CAMPOS.find(([c]) => !campos.has(c));
  if (falta) throw new Error(`O molde da amostra não tem o texto "${falta[0]}".`);
  return { arquivos, principal, projeto, lados, mesas, capas, lugares };
}

function emDuasLinhas(texto: string, fonte: Fonte): string {
  const p = texto.split(' ');
  return p.slice(1).map((_, i) => `${p.slice(0, i + 1).join(' ')}\n${p.slice(i + 1).join(' ')}`).sort((a, b) => fonte.largura(a) - fonte.largura(b))[0] ?? texto;
}

/** O texto e o tamanho que cabem no lugar. */
export function ajustarTexto(campo: Campo, texto: string, maior: number, fonte: Fonte): { texto: string; tamanho: number } {
  const cabe = (t: string, limite: number): number => Math.floor(Math.min(limite, LARGURA[campo] / fonte.largura(t)) * 10) / 10;
  const tamanho = cabe(texto, maior);
  if (campo !== 'cor' || tamanho >= DUAS_LINHAS.abaixoDe || !texto.includes(' ')) return { texto, tamanho };
  const duas = emDuasLinhas(texto, fonte);
  return { texto: duas, tamanho: cabe(duas, Math.min(maior, DUAS_LINHAS.tamanho)) };
}

function desenho({ pontos, faces }: Malha): string {
  let v = '', t = '';
  for (let i = 0; i < pontos.length; i += 3) v += `<vertex x="${arredondar(pontos[i])}" y="${arredondar(pontos[i + 1])}" z="${arredondar(pontos[i + 2])}"/>`;
  for (let i = 0; i < faces.length; i += 3) t += `<triangle v1="${faces[i]}" v2="${faces[i + 1]}" v3="${faces[i + 2]}"/>`;
  return `<mesh><vertices>${v}</vertices><triangles>${t}</triangles></mesh>`;
}

/** Cada pedido é uma linha de filamento. As capas vêm antes, uma mesa para cada linha. */
export function gerarAmostra(molde: Uint8Array, fonte: Fonte, ...pedidos: PedidoDeAmostra[]): Uint8Array {
  const m = abrirMolde(molde), porMesa = Math.max(...m.mesas.map((_, i) => m.lugares.filter((o) => o.mesa === i).length)), lugares = m.lugares.filter((o) => o.mesa === m.lugares[0].mesa);
  // Todas as amostras saem da primeira. As outras do molde só dizem o lugar e o filamento.
  const amostra = m.lugares[0], moldeDasCapas = [...new Set(m.capas.map((o) => o.mesa))], varias = pedidos.length > 1;
  const mesas: { qual: number; nome: string }[] = [];
  const pecas = pedidos.filter((p) => p.capas).flatMap(({ marca, linha }) => moldeDasCapas.flatMap((qual) => {
    const mesa = mesas.push({ qual, nome: m.mesas[qual].nome + (varias ? ` - ${escapar(`${marca} ${linha}`)}` : '') }) - 1;
    return m.capas.filter((o) => o.mesa === qual).map((o) => ({ base: o, lugar: o, mesa, nome: chave(o.cabeca, 'name') + (varias ? ` - ${escapar(linha)}` : ''), textos: { marca, linha } as Partial<Record<Campo, string>> }));
  }));
  const mesasDasCapas = mesas.length;
  let quantas = 0;
  for (const grupo of porMaterial(pedidos.flatMap(({ marca, material, linha, cores }) => cores.map((c) => ({ ...c, marca, material, linha }))))) {
    grupo.forEach(({ nome, sku, marca, linha }, i) => {
      if (i % porMesa === 0) mesas.push({ qual: amostra.mesa, nome: m.mesas[amostra.mesa].nome });
      pecas.push({ base: amostra, lugar: lugares[i % porMesa], mesa: mesas.length - 1, nome: `Sample ${++quantas} - ${escapar(varias ? `${linha} - ${nome}` : nome)}`, textos: { cor: nome, material: linha, sku, marca, linha } });
    });
  }
  const colunas = Math.ceil(Math.sqrt(mesas.length));

  const saida: Record<string, Uint8Array> = {};
  let numero = 0, recursos = '', itens = '', ajustes = '';
  const instancias = mesas.map(() => ''), ligacoes: string[] = [];
  const cabecalho = `<?xml version="1.0" encoding="UTF-8"?>\n${/<model\s[^>]*>/.exec(m.principal)![0]}`;
  pecas.forEach((p, i) => {
    const arquivo = `/3D/Objects/object_${i + 1}.model`;
    let malhas = '', componentes = '', partes = '';
    for (const parte of p.base.partes) {
      const escrito = parte.campo && p.textos[parte.campo];
      if (parte.campo && !escrito) continue;
      const id = String(++numero);
      let { malha, xml } = parte;
      if (parte.campo && escrito) {
        const { texto, tamanho } = ajustarTexto(parte.campo, escrito, Number(atributo(xml, 'font_size')), fonte);
        malha = desenho(fonte.malha(texto, tamanho, Number(atributo(xml, 'thickness'))));
        xml = xml.replace(/<text_info\s[^>]*>/, (t) => trocarAtributo(trocarAtributo(trocarAtributo(t, 'text', escapar(texto)), 'font_size', String(tamanho)), 'font_name', escapar(fonte.nome)));
      }
      malhas += `<object id="${id}" p:UUID="${randomUUID()}" type="model">${malha}</object>`;
      componentes += trocarAtributo(trocarAtributo(trocarAtributo(parte.componente, 'objectid', id), 'p:UUID', randomUUID()), 'p:path', arquivo);
      partes += `    ${trocarAtributo(xml, 'id', id).replace(/ uuid="[^"]*"/, '').replace(/\s*<mesh_stat[^>]*>/, '').replace(/\s*<metadata key="source_[^>]*>/g, '')}\n`;
    }
    const id = String(++numero), canto = [(p.mesa % colunas) * m.lados[0] * PASSO, -Math.floor(p.mesa / colunas) * m.lados[1] * PASSO];
    const onde = p.lugar.onde.map((x, k) => arredondar(k === 9 ? x + canto[0] : k === 10 ? x + canto[1] : x)).join(' ');
    recursos += `  <object id="${id}" p:UUID="${randomUUID()}" type="model"><components>${componentes}</components></object>\n`;
    itens += `  <item objectid="${id}" p:UUID="${randomUUID()}" transform="${onde}" printable="1"/>\n`;
    ajustes += `  <object id="${id}">${trocarChave(trocarChave(p.base.cabeca, 'name', p.nome), 'extruder', p.lugar.ferramenta).trimEnd()}\n${partes}  </object>\n`;
    instancias[p.mesa] += `    <model_instance>\n      <metadata key="object_id" value="${id}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${1000 + i}"/>\n    </model_instance>\n`;
    saida[arquivo.slice(1)] = strToU8(`${cabecalho}\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>${malhas}</resources>\n <build/>\n</model>\n`);
    ligacoes.push(` <Relationship Target="${arquivo}" Id="rel-${i + 1}" Type="${TIPO}"/>`);
  });

  let deAmostras = 0;
  const marcas = new Set(pedidos.map((p) => p.marca)), titulo = escapar(varias ? (marcas.size === 1 ? pedidos[0].marca : 'Filament samples') : `${pedidos[0].marca} ${pedidos[0].linha}`), quantasDeAmostras = mesas.length - mesasDasCapas;
  const placas = mesas.map(({ qual, nome }, i) => {
    const meu = i < mesasDasCapas || quantasDeAmostras === 1 ? nome : `${nome} (${++deAmostras})`;
    // As imagens do molde mostram os textos dele. O fatiador desenha outras.
    const cabeca = m.mesas[qual].xml.split('<model_instance>')[0].replace(/<\/plate>/, '').replace(/\s*<metadata key="[a-z_]*_file"[^>]*>/g, '');
    return `  ${trocarChave(trocarChave(cabeca, 'plater_id', String(i + 1)), 'plater_name', meu).trimEnd()}\n${instancias[i]}  </plate>\n`;
  }).join('');
  const dados = [...m.principal.matchAll(/ *<metadata name="([^"]*)">[^<]*<\/metadata>\n?/g)].filter((x) => !/^Designer|^Profile|^Title$/.test(x[1])).map((x) => x[0]).join('');

  saida[PRINCIPAL] = strToU8(`${cabecalho}\n${dados} <metadata name="Title">${titulo}</metadata>\n <resources>\n${recursos} </resources>\n <build p:UUID="${randomUUID()}">\n${itens} </build>\n</model>\n`);
  saida[AJUSTES] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${ajustes}${placas}</config>\n`);
  saida[LIGACOES] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${ligacoes.join('\n')}\n</Relationships>\n`);
  saida['_rels/.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/${PRINCIPAL}" Id="rel-1" Type="${TIPO}"/>\n</Relationships>\n`);
  saida[PROJETO] = m.arquivos[PROJETO];
  saida['[Content_Types].xml'] = m.arquivos['[Content_Types].xml'];
  // Mais compressão deixaria o programa parado por vários segundos em uma linha com muitas cores.
  return zipSync(saida, { level: 1 });
}

/** Quantas mesas o arquivo teria, com quatro amostras em cada. */
export const contarMesas = (pedidos: readonly PedidoDeAmostra[]): number => pedidos.filter((p) => p.capas).length + porMaterial(pedidos.flatMap(({ material, linha, cores }) => cores.map(() => ({ material, linha })))).reduce((n, g) => n + Math.ceil(g.length / 4), 0);

const GUARDADA = /^amostra-filamento(-\d+)?\.3mf$/;

/** Fica um arquivo só, trocado a cada vez. Se outro programa estiver segurando o anterior, usa outro nome e ele sai na próxima. */
export async function guardarAmostra(pasta: string, dados: Uint8Array): Promise<string> {
  await mkdir(pasta, { recursive: true });
  await Promise.all((await readdir(pasta)).filter((x) => GUARDADA.test(x)).map((x) => rm(join(pasta, x)).catch(() => undefined)));
  for (let n = 1; ; n++) {
    const nome = `amostra-filamento${n > 1 ? `-${n}` : ''}.3mf`;
    try { await writeFile(join(pasta, nome), dados, { flag: 'wx' }); return nome; } catch (erro) { if (n > 20 || !['EEXIST', 'EPERM', 'EBUSY'].includes((erro as NodeJS.ErrnoException).code ?? '')) throw erro; }
  }
}
