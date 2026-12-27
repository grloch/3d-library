import { constants } from 'node:fs';
import { access, copyFile, cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { type UnzipFileInfo, unzip } from 'fflate';
import { ehLink, paraPasta, sugerirNome, VERSAO } from '../shared/nomes';
import { limparTags } from '../shared/tags';
import type { Adicao, EdicaoDePasta, EdicaoDeProjeto, Fonte, PedidoDeVersao, ResultadoDaAdicao } from '../shared/tipos';
import { contem } from './pastas';
import { DADOS, DADOS_DA_PASTA, DOCUMENTO, GUIA, ignorada, MODELO } from './varredura';

const PRIMEIRA = 'v01-original';
const ARQUIVOS_MAXIMOS = 2000;
const ZIP_MAXIMO = 2 * 1024 ** 3;

type Objeto = Record<string, unknown>;
export interface FonteLocal extends Fonte { caminho: string }

const ehObjeto = (x: unknown): x is Objeto => typeof x === 'object' && x !== null && !Array.isArray(x);
const existe = (c: string): Promise<boolean> => access(c).then(() => true, () => false);
const util = (nome: string): boolean => MODELO.test(nome) || DOCUMENTO.test(nome) || GUIA.test(nome);

/** Lê para editar. Um arquivo com erro para tudo: gravar por cima perderia o que o usuário escreveu. */
async function lerParaEditar(arquivo: string): Promise<Objeto | null> {
  const texto = await readFile(arquivo, 'utf8').catch((erro: NodeJS.ErrnoException) => { if (erro.code === 'ENOENT') return null; throw erro; });
  if (texto === null) return null;
  const lido: unknown = JSON.parse(texto.replace(/^\uFEFF/, ''));
  if (!ehObjeto(lido)) throw new Error(`${basename(arquivo)} não tem o formato esperado.`);
  return lido;
}

async function gravarJson(arquivo: string, dados: Objeto): Promise<void> {
  await writeFile(`${arquivo}.novo`, `${JSON.stringify(dados, null, 2)}\n`);
  await rename(`${arquivo}.novo`, arquivo);
}

function por(em: Objeto, chave: string, valor: string | undefined): void {
  if (valor === undefined) return;
  if (valor.trim()) em[chave] = valor.trim();
  else delete em[chave];
}

/** Só uma versão é a atual: as outras que estavam assim viram antigas. */
function aposentarAtual(versoes: Objeto, menos: string): void {
  for (const [k, v] of Object.entries(versoes)) if (k !== menos && ehObjeto(v) && typeof v.estado === 'string' && v.estado.toLowerCase() === 'atual') versoes[k] = { ...v, estado: 'Antiga' };
}

export async function editarProjeto(pasta: string, m: EdicaoDeProjeto, automatico = true): Promise<void> {
  const arquivo = join(pasta, DADOS), antes = await lerParaEditar(arquivo);
  // Criado pelo programa: não pode mudar o jeito como as pastas de dentro são entendidas.
  const d: Objeto = antes ?? (automatico ? { automatico: true } : {});
  if (m.link?.trim() && !ehLink(m.link.trim())) throw new Error('Endereço inválido.');
  por(d, 'nome', m.nome);
  por(d, 'descricao', m.descricao);
  por(d, 'link', m.link);
  if (m.versao) {
    const versoes: Objeto = ehObjeto(d.versoes) ? d.versoes : {}, atual = versoes[m.versao.pasta], v: Objeto = ehObjeto(atual) ? atual : {};
    por(v, 'resumo', m.versao.resumo);
    por(v, 'estado', m.versao.estado);
    if (m.versao.remix !== undefined) v.remix = m.versao.remix;
    if (m.versao.marcas) { const marcas = limparTags(m.versao.marcas); if (marcas.length) v.marcas = marcas; else delete v.marcas; }
    if (m.versao.estado?.trim().toLowerCase() === 'atual') aposentarAtual(versoes, m.versao.pasta);
    versoes[m.versao.pasta] = v;
    d.versoes = versoes;
  }
  await gravarJson(arquivo, d);
}

export async function editarPasta(pasta: string, m: EdicaoDePasta): Promise<void> {
  const arquivo = join(pasta, DADOS_DA_PASTA), d = (await lerParaEditar(arquivo)) ?? {};
  por(d, 'nome', m.nome);
  por(d, 'descricao', m.descricao);
  await gravarJson(arquivo, d);
}

/** Uma pasta que ainda não existe: vaso, vaso-2, vaso-3... */
async function livre(caminho: string): Promise<string> {
  for (let i = 1; ; i++) { const c = i === 1 ? caminho : `${caminho}-${i}`; if (!(await existe(c))) return c; }
}

type Lixeira = (caminho: string) => Promise<void>;

/** Copia ou move, sem nunca gravar por cima. De um disco para outro, copia e manda o original para a lixeira. */
async function levar(de: string, para: string, mover: boolean, lixeira: Lixeira): Promise<void> {
  if (await existe(para)) throw new Error(`Já existe: ${para}`);
  if (mover) {
    try { await rename(de, para); return; } catch (erro) { if ((erro as NodeJS.ErrnoException).code !== 'EXDEV') throw erro; }
  }
  if ((await stat(de)).isDirectory()) await cp(de, para, { recursive: true, errorOnExist: true, force: false });
  else await copyFile(de, para, constants.COPYFILE_EXCL);
  if (mover) await lixeira(de);
}

export async function moverProjeto(projeto: string, destino: string, novaPasta: string, lixeira: Lixeira): Promise<string> {
  const onde = novaPasta.trim() ? join(destino, paraPasta(novaPasta)) : destino, para = join(onde, basename(projeto));
  if (contem(projeto, onde)) throw new Error('A pasta de destino está dentro do projeto.');
  if (resolve(para) === resolve(projeto)) return projeto;
  if (await existe(para)) throw new Error(`Já existe: ${para}`);
  await mkdir(onde, { recursive: true });
  await levar(projeto, para, true, lixeira);
  return para;
}

async function arquivosDe(pasta: string, antes = '', saida: string[] = []): Promise<string[]> {
  for (const i of await readdir(pasta, { withFileTypes: true })) {
    if (saida.length >= ARQUIVOS_MAXIMOS) break;
    if (i.isDirectory() && !ignorada(i.name)) await arquivosDe(join(pasta, i.name), `${antes}${i.name}/`, saida);
    else if (i.isFile()) saida.push(antes + i.name);
  }
  return saida;
}

/** Tira do zip só modelos, documentos e guias, com um limite de tamanho. */
async function abrirZip(caminho: string, extrair: boolean): Promise<{ nomes: string[]; conteudo: Record<string, Uint8Array> }> {
  const nomes: string[] = [];
  let soma = 0;
  const filter = (a: UnzipFileInfo): boolean => {
    const nome = a.name.replaceAll('\\', '/'), partes = nome.split('/');
    // Um zip pode trazer caminhos que saem da pasta de destino.
    if (nome.startsWith('/') || nome.includes(':') || partes.some((p) => p === '..' || ignorada(p)) || partes.includes('__MACOSX') || !util(nome)) return false;
    if ((soma += a.originalSize) > ZIP_MAXIMO || nomes.length >= ARQUIVOS_MAXIMOS) throw new Error('O zip é grande demais.');
    nomes.push(nome);
    return extrair;
  };
  const dados = await readFile(caminho);
  const conteudo = await new Promise<Record<string, Uint8Array>>((ok, falhou) => {
    try { unzip(dados, { filter }, (erro, x) => (erro ? falhou(erro) : ok(x))); } catch (erro) { falhou(erro as Error); }
  });
  return { nomes, conteudo };
}

/** Diz o que há em um arquivo, pasta ou zip que o usuário escolheu. Nulo se não houver nenhum modelo. */
export async function analisarFonte(caminho: string, id: string): Promise<FonteLocal | null> {
  const s = await stat(caminho), nome = basename(caminho), base = { id, caminho, nome, sugestao: sugerirNome(nome), modificado: s.mtimeMs };
  if (s.isDirectory()) {
    const modelos = (await arquivosDe(caminho)).filter((a) => MODELO.test(a)).length;
    return modelos ? { ...base, tipo: 'pasta', modelos, bytes: 0 } : null;
  }
  if (MODELO.test(nome)) return { ...base, tipo: 'arquivo', modelos: 1, bytes: s.size };
  if (extname(nome).toLowerCase() !== '.zip') return null;
  const modelos = (await abrirZip(caminho, false)).nomes.filter((a) => MODELO.test(a)).length;
  return modelos ? { ...base, tipo: 'zip', modelos, bytes: s.size } : null;
}

async function porNaPasta(f: FonteLocal, projeto: string, mover: boolean, lixeira: Lixeira): Promise<void> {
  const versao = join(projeto, PRIMEIRA);
  if (f.tipo === 'pasta') {
    // Uma pasta que já tem v1, v2... continua com as versões dela.
    const itens = await readdir(f.caminho, { withFileTypes: true }), pronta = itens.some((i) => i.name === DADOS || (i.isDirectory() && VERSAO.test(i.name)));
    if (!pronta) await mkdir(projeto);
    await levar(f.caminho, pronta ? projeto : versao, mover, lixeira);
    return;
  }
  await mkdir(versao, { recursive: true });
  if (f.tipo === 'arquivo') await levar(f.caminho, join(versao, `${basename(projeto)}-v01${extname(f.nome).toLowerCase()}`), mover, lixeira);
  else await tirarDoZip(f, versao, mover, lixeira);
}

async function tirarDoZip(f: FonteLocal, versao: string, mover: boolean, lixeira: Lixeira): Promise<void> {
  const { conteudo } = await abrirZip(f.caminho, true);
  for (const [nome, bytes] of Object.entries(conteudo)) {
    const para = resolve(versao, nome.replaceAll('\\', '/'));
    if (!contem(versao, para)) throw new Error('Caminho inválido no zip.');
    await mkdir(dirname(para), { recursive: true });
    await writeFile(para, bytes, { flag: 'wx' });
  }
  if (mover) await lixeira(f.caminho);
}

/** Cada item vira um projeto. A falha de um não impede os outros. */
export async function adicionar(a: Adicao, fontes: ReadonlyMap<string, FonteLocal>, lixeira: Lixeira): Promise<ResultadoDaAdicao[]> {
  const onde = a.novaPasta.trim() ? join(a.destino, paraPasta(a.novaPasta)) : a.destino, saida: ResultadoDaAdicao[] = [];
  for (const item of a.itens) {
    let projeto: string | null = null;
    try {
      const f = fontes.get(item.id);
      if (!f) throw new Error('Arquivo não encontrado.');
      if (f.tipo === 'pasta' && contem(f.caminho, onde)) throw new Error('A pasta de destino está dentro da que você escolheu.');
      const nome = item.nome.trim() || f.sugestao;
      await mkdir(onde, { recursive: true });
      projeto = await livre(join(onde, paraPasta(nome)));
      await porNaPasta(f, projeto, a.mover, lixeira);
      const comOriginal = await existe(join(projeto, PRIMEIRA));
      await editarProjeto(projeto, { nome, descricao: item.descricao || undefined, link: item.link || undefined, versao: comOriginal ? { pasta: PRIMEIRA, estado: 'Original' } : undefined }, !comOriginal);
      saida.push({ id: item.id, caminho: projeto });
    } catch (erro) {
      // Uma cópia pela metade é só nossa e pode sair. Ao mover, nada é apagado.
      if (projeto && !a.mover) await rm(projeto, { recursive: true, force: true }).catch(() => undefined);
      saida.push({ id: item.id, erro: erro instanceof Error ? erro.message : String(erro) });
    }
  }
  return saida;
}

/** v03 depois de v02, com a mesma quantidade de algarismos. Arquivos sem pasta de versão contam como a primeira. */
async function proximoNumero(projeto: string): Promise<string> {
  const numeros = (await readdir(projeto, { withFileTypes: true })).filter((i) => i.isDirectory() && VERSAO.test(i.name)).map((i) => /\d+/.exec(i.name)![0]);
  return String(Math.max(1, ...numeros.map(Number)) + 1).padStart(numeros.length ? Math.max(...numeros.map((n) => n.length)) : 2, '0');
}

/** Junta as fontes em uma pasta nova, ao lado das outras versões. */
export async function novaVersao(projeto: string, p: PedidoDeVersao, fontes: ReadonlyMap<string, FonteLocal>, lixeira: Lixeira): Promise<string> {
  const escolhidas = p.fontes.map((id) => fontes.get(id));
  if (!escolhidas.length || !escolhidas.every((f) => f !== undefined)) throw new Error('Arquivo não encontrado.');
  if (escolhidas.some((f) => f.tipo === 'pasta' && contem(f.caminho, projeto))) throw new Error('O projeto está dentro da pasta escolhida.');
  // Um projeto.json com erro para aqui, antes de mexer em qualquer arquivo.
  const dados = await lerParaEditar(join(projeto, DADOS)), antigas: Objeto = ehObjeto(dados?.versoes) ? dados.versoes : {};
  const numero = await proximoNumero(projeto), pasta = `v${numero}${p.nome.trim() ? `-${paraPasta(p.nome)}` : ''}`, versao = join(projeto, pasta);
  if (await existe(versao)) throw new Error(`Já existe: ${versao}`);
  try {
    const [unica] = escolhidas;
    if (escolhidas.length === 1 && unica.tipo === 'pasta') await levar(unica.caminho, versao, p.mover, lixeira);
    else {
      await mkdir(versao);
      for (const f of escolhidas) {
        if (f.tipo === 'zip') await tirarDoZip(f, escolhidas.length === 1 ? versao : join(versao, paraPasta(f.sugestao)), p.mover, lixeira);
        else await levar(f.caminho, join(versao, escolhidas.length === 1 ? `${basename(projeto)}-v${numero}${extname(f.nome).toLowerCase()}` : f.nome), p.mover, lixeira);
      }
    }
  } catch (erro) {
    if (!p.mover) await rm(versao, { recursive: true, force: true }).catch(() => undefined);
    throw erro;
  }
  // Sem pastas de versão, é preciso anotar que esta pasta é uma versão, e não outro projeto.
  const anotar = p.semVersoes || Object.values(antigas).some((v) => ehObjeto(v) && v.adicionada === true);
  const versoes: Objeto = { ...antigas };
  if (p.semVersoes) { const base = ehObjeto(antigas['']) ? antigas[''] : {}; versoes[''] = { estado: 'Original', ...base }; }
  if (p.atual) aposentarAtual(versoes, pasta);
  versoes[pasta] = { ...(p.atual && { estado: 'Atual' }), ...(p.resumo.trim() && { resumo: p.resumo.trim() }), ...(p.remix && { remix: true }), ...(p.marcas.length && { marcas: limparTags(p.marcas) }), ...(anotar && { adicionada: true }) };
  await gravarJson(join(projeto, DADOS), { ...(dados ?? { automatico: true }), versoes });
  return versao;
}
