import { createHash } from 'node:crypto';
import { type FSWatcher, watch } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, net, protocol, shell } from 'electron';
import { limparFabricantes, limparMateriais, limparPaletas, limparPedido, MESAS_NO_FATIADOR, pedidoCompleto, type ResultadoDaAmostra } from '../shared/amostra';
import { ehIdioma } from '../shared/idiomas';
import { limparMarcas } from '../shared/marcas';
import { type Adicao, type Biblioteca, type EdicaoDePasta, type EdicaoDeProjeto, type Fonte, ehOrdem, type Importacao, type MudancaDeTags, type PedidoDeVersao, type Preferencias, type TipoArquivo } from '../shared/tipos';
import { contarMesas, gerarAmostra, guardarAmostra } from './amostra';
import { cuidarDasAtualizacoes } from './atualizacao';
import { Dados } from './dados';
import { abrirFonte, type Fonte as FonteDeLetras } from './letras';
import { contem, juntarPastas } from './pastas';
import { adicionar, analisarFonte, editarPasta, editarProjeto, type FonteLocal, moverProjeto, novaVersao } from './organizar';
import { ignorada, lerBiblioteca, medir, tipoDe } from './varredura';

const ESQUEMA = 'app';
const INICIO = `${ESQUEMA}://library/index.html`;
/** Mudar este número faz todas as capas serem desenhadas de novo. */
const EDICAO_DAS_CAPAS = 1;
const ESPERA_DA_ATUALIZACAO_MS = 700;
const TAMANHO_MAXIMO_DO_GUIA = 2 * 1024 * 1024;
const IMAGENS: Readonly<Record<string, string>> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const FILTRO_DE_TAGS = [{ name: 'JSON', extensions: ['json'] }];

const tela = join(import.meta.dirname, '../renderer');
const enderecoDev = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
/** Pasta de dados alternativa, para testes. */
if (process.env.LIBRARY_3D_DADOS) app.setPath('userData', resolve(process.env.LIBRARY_3D_DADOS));

let janela: BrowserWindow | null = null;
let dados: Dados;
let vigias: FSWatcher[] = [];
let espera: NodeJS.Timeout | undefined;
/** O que o usuário escolheu para adicionar. A tela só conhece os números, nunca os caminhos. */
const fontes = new Map<string, FonteLocal>();

/** A tela só alcança o que está dentro das pastas que o usuário escolheu. */
function permitido(caminho: unknown): string {
  if (typeof caminho !== 'string') throw new Error('Caminho inválido.');
  const inteiro = resolve(caminho);
  if (!dados.pastas.some((p) => contem(p, inteiro))) throw new Error('Caminho fora das pastas escolhidas.');
  return inteiro;
}

function permitidoDoTipo(caminho: unknown, tipo: Exclude<TipoArquivo, 'outro'>): string {
  const inteiro = permitido(caminho);
  if (tipoDe(inteiro) !== tipo) throw new Error(`Não é um ${tipo}.`);
  return inteiro;
}

async function arquivoDaCapa(caminho: unknown): Promise<string> {
  const inteiro = permitidoDoTipo(caminho, 'modelo'), { size, mtimeMs } = await stat(inteiro);
  const chave = createHash('sha1').update([EDICAO_DAS_CAPAS, inteiro, size, mtimeMs].join('|')).digest('hex');
  return join(app.getPath('userData'), 'capas', `${chave}.png`);
}

/** Uma pasta da biblioteca que pode receber projetos ou mudar de nome. */
async function permitidaComoPasta(caminho: unknown): Promise<string> {
  const inteiro = permitido(caminho);
  if (!(await stat(inteiro)).isDirectory()) throw new Error('Não é uma pasta.');
  return inteiro;
}

const EXTENSAO_ACEITA = /\.(stl|3mf|zip)$/i;
const DOWNLOAD_MAXIMO = 1024 ** 3;

async function registrarFontes(caminhos: readonly string[]): Promise<Fonte[]> {
  const saida: Fonte[] = [];
  for (const c of caminhos.slice(0, 500)) {
    const antiga = [...fontes.values()].find((f) => f.caminho === resolve(c)), mudou = antiga && (await stat(antiga.caminho).catch(() => null))?.mtimeMs !== antiga.modificado;
    const f = antiga && !mudou && antiga.tipo !== 'pasta' ? antiga : await analisarFonte(resolve(c), antiga?.id ?? String(fontes.size + 1)).catch((erro) => { console.error('Fonte:', erro); return null; });
    if (!f) continue;
    fontes.set(f.id, f);
    const { caminho: _, ...semCaminho } = f;
    saida.push(semCaminho);
  }
  return saida;
}

async function baixar(endereco: unknown): Promise<Fonte> {
  const url = new URL(String(endereco)), nome = basename(decodeURIComponent(url.pathname)).replace(/[<>:"/\\|?*]/g, '_');
  if (!/^https?:$/.test(url.protocol) || !EXTENSAO_ACEITA.test(nome)) throw new Error('O endereço não aponta para um STL, 3MF ou zip.');
  const r = await net.fetch(url.href);
  if (!r.ok || !r.body) throw new Error(`O site respondeu ${r.status}.`);
  const partes: Uint8Array[] = [];
  let soma = 0;
  for await (const parte of r.body as unknown as AsyncIterable<Uint8Array>) {
    if ((soma += parte.length) > DOWNLOAD_MAXIMO) throw new Error('O arquivo é grande demais.');
    partes.push(parte);
  }
  const arquivo = join(await mkdtemp(join(app.getPath('temp'), '3d-library-')), nome);
  await writeFile(arquivo, Buffer.concat(partes));
  const [f] = await registrarFontes([arquivo]);
  if (!f) throw new Error('O arquivo baixado não tem nenhum modelo.');
  return f;
}

const MODELOS = join(app.getAppPath(), 'modelos');
/** A do molde vem com o Windows. Nos outros sistemas, vale a que vai com o programa. */
async function fonteDasAmostras(): Promise<FonteDeLetras> {
  const doWindows = process.env.WINDIR && await readFile(join(process.env.WINDIR, 'Fonts', 'seguisb.ttf')).catch(() => null);
  return doWindows ? abrirFonte('Segoe UI Semibold', doWindows) : abrirFonte('Open Sans SemiBold', await readFile(join(MODELOS, 'open-sans-latin-600-normal.woff')));
}

async function abrirAmostra(recebido: unknown): Promise<ResultadoDaAmostra> {
  const pedidos = (Array.isArray(recebido) ? recebido : []).map(limparPedido);
  if (!pedidos.length || !pedidos.every(pedidoCompleto)) throw new Error('Faltam dados da amostra.');
  if (contarMesas(pedidos) > MESAS_NO_FATIADOR) return { estado: 'mesas' };
  const fonte = await fonteDasAmostras(), faltam = fonte.falta(pedidos.flatMap((p) => [p.marca, p.linha, ...p.cores.flatMap((c) => [c.nome, c.sku])]).join(''));
  if (faltam.length) return { estado: 'letras', faltam: faltam.join(' ') };
  const pronta = gerarAmostra(await readFile(join(MODELOS, 'amostra-filamento.3mf')), fonte, ...pedidos);
  const pasta = join(app.getPath('userData'), 'amostras'), nome = await guardarAmostra(pasta, pronta);
  await abrir(join(pasta, nome));
  return { estado: 'aberta', nome };
}

async function abrir(inteiro: string): Promise<void> {
  const erro = await shell.openPath(inteiro);
  if (erro) throw new Error(erro);
}

async function listar(): Promise<Biblioteca> {
  const lidas = await Promise.all(dados.pastas.map(async (caminho) => {
    const disponivel = await stat(caminho).then((s) => s.isDirectory(), () => false);
    return { pasta: { caminho, nome: basename(caminho) || caminho, disponivel }, ...(disponivel ? await lerBiblioteca(caminho) : { projetos: [], arvore: [] }) };
  }));
  const projetos = lidas.flatMap((l) => l.projetos), modelos = projetos.flatMap((p) => p.versoes.flatMap((v) => v.arquivos.filter((a) => a.tipo === 'modelo')));
  await dados.etiquetar(modelos);
  return { pastas: lidas.map((l) => l.pasta), arvore: lidas.flatMap((l) => l.arvore), projetos, fila: dados.fila };
}

const avisarMudanca = (): void => {
  clearTimeout(espera);
  espera = setTimeout(() => janela?.webContents.send('mudou'), ESPERA_DA_ATUALIZACAO_MS);
};

/** A lista se atualiza sozinha quando algo muda nas pastas escolhidas. */
function vigiar(): void {
  for (const v of vigias) v.close();
  vigias = [];
  for (const pasta of dados.pastas) {
    try {
      const v = watch(pasta, { recursive: true }, (_tipo, nome) => { if (!nome?.split(/[\\/]/).some(ignorada)) avisarMudanca(); });
      v.on('error', (erro) => { console.error(`Sem atualização automática em ${pasta}:`, erro); v.close(); vigias = vigias.filter((x) => x !== v); avisarMudanca(); });
      vigias.push(v);
    } catch (erro) {
      console.error(`Sem atualização automática em ${pasta}:`, erro);
    }
  }
}

async function mudarPastas(pastas: string[]): Promise<void> {
  await dados.mudar({ pastas });
  vigiar();
}

function registrarPedidos(): void {
  ipcMain.handle('preferencias', (): Preferencias => ({ idioma: dados.idioma, ordem: dados.ordem, marcas: dados.marcas, paletas: dados.paletas, fabricantes: dados.fabricantes, materiais: dados.materiais, idiomasDoSistema: app.getPreferredSystemLanguages(), versao: app.getVersion() }));
  ipcMain.handle('mudarIdioma', (_e, idioma) => dados.mudar({ idioma: ehIdioma(idioma) ? idioma : 'auto' }));
  ipcMain.handle('mudarOrdem', (_e, ordem) => dados.mudar({ ordem: ehOrdem(ordem) ? ordem : 'nome' }));
  ipcMain.handle('mudarMateriais', (_e, nomes) => dados.mudar({ materiais: limparMateriais(nomes) }));
  ipcMain.handle('mudarFabricantes', (_e, nomes) => dados.mudar({ fabricantes: limparFabricantes(nomes) }));
  ipcMain.handle('mudarMarcas', (_e, marcas) => dados.mudar({ marcas: limparMarcas(marcas) }));
  ipcMain.handle('listar', listar);
  ipcMain.handle('mudarFila', (_e, fila: unknown) => dados.mudar({ fila: Array.isArray(fila) ? [...new Set(fila.filter((x) => typeof x === 'string'))] : [] }));
  ipcMain.handle('escolherPastas', async (_e, titulo) => {
    if (!janela) return;
    const { canceled, filePaths } = await dialog.showOpenDialog(janela, { title: String(titulo), properties: ['openDirectory', 'multiSelections'] });
    if (!canceled) await mudarPastas(juntarPastas(dados.pastas, filePaths));
  });
  ipcMain.handle('removerPasta', (_e, caminho) => mudarPastas(dados.pastas.filter((p) => p !== caminho)));
  ipcMain.handle('mudarTags', async (_e, caminho, mudanca: MudancaDeTags) => {
    const inteiro = permitidoDoTipo(caminho, 'modelo');
    await dados.mudarTags({ caminho: inteiro, ...(await medir(inteiro)) }, mudanca);
  });
  ipcMain.handle('exportarTags', async (_e, titulo): Promise<boolean> => {
    if (!janela) return false;
    const { canceled, filePath } = await dialog.showSaveDialog(janela, { title: String(titulo), defaultPath: join(app.getPath('documents'), '3d-library-tags.json'), filters: FILTRO_DE_TAGS });
    if (canceled || !filePath) return false;
    await writeFile(filePath, dados.exportar());
    return true;
  });
  ipcMain.handle('importarTags', async (_e, titulo): Promise<Importacao> => {
    if (!janela) return { estado: 'cancelada' };
    const { canceled, filePaths } = await dialog.showOpenDialog(janela, { title: String(titulo), properties: ['openFile'], filters: FILTRO_DE_TAGS });
    if (canceled || !filePaths.length) return { estado: 'cancelada' };
    const arquivos = await dados.importar(await readFile(filePaths[0], 'utf8'));
    return arquivos === null ? { estado: 'invalida' } : { estado: 'pronta', arquivos };
  });
  ipcMain.handle('mudarPaletas', (_e, paletas) => dados.mudar({ paletas: limparPaletas(paletas) }));
  ipcMain.handle('abrirAmostra', (_e, pedidos) => abrirAmostra(pedidos));
  ipcMain.handle('lerModelo', (_e, caminho) => readFile(permitidoDoTipo(caminho, 'modelo')));
  ipcMain.handle('lerCapa', async (_e, caminho) => readFile(await arquivoDaCapa(caminho)).catch(() => null));
  ipcMain.handle('gravarCapa', async (_e, caminho, png: Uint8Array) => {
    const destino = await arquivoDaCapa(caminho);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, png);
  });
  ipcMain.handle('abrirPasta', async (_e, caminho) => {
    const inteiro = permitido(caminho);
    if (!(await stat(inteiro)).isDirectory()) throw new Error('Não é uma pasta.');
    await abrir(inteiro);
  });
  ipcMain.handle('abrirModelo', (_e, caminho) => abrir(permitidoDoTipo(caminho, 'modelo')));
  ipcMain.handle('abrirDocumento', (_e, caminho) => abrir(permitidoDoTipo(caminho, 'documento')));
  ipcMain.handle('editarProjeto', async (_e, caminho, edicao: EdicaoDeProjeto) => editarProjeto(await permitidaComoPasta(caminho), edicao));
  ipcMain.handle('editarPasta', async (_e, caminho, edicao: EdicaoDePasta) => editarPasta(await permitidaComoPasta(caminho), edicao));
  ipcMain.handle('moverProjeto', async (_e, caminho, destino, novaPasta) => {
    const projeto = await permitidaComoPasta(caminho);
    if (dados.pastas.some((p) => contem(projeto, p))) throw new Error('Esta é uma das pastas escolhidas.');
    const novo = await moverProjeto(projeto, await permitidaComoPasta(destino), String(novaPasta), (c) => shell.trashItem(c));
    await dados.levarNaFila(projeto, novo);
    return novo;
  });
  ipcMain.handle('escolherFontes', async (_e, tipo) => {
    if (!janela) return [];
    const { canceled, filePaths } = await dialog.showOpenDialog(janela, tipo === 'pastas'
      ? { properties: ['openDirectory', 'multiSelections'] }
      : { properties: ['openFile', 'multiSelections'], filters: [{ name: 'STL, 3MF, ZIP', extensions: ['stl', '3mf', 'zip'] }] });
    return canceled ? [] : registrarFontes(filePaths);
  });
  ipcMain.handle('receberFontes', (_e, caminhos: unknown) => registrarFontes(Array.isArray(caminhos) ? caminhos.filter((c) => typeof c === 'string' && c !== '') : []));
  ipcMain.handle('novosDownloads', async (_e, desde) => {
    const onde = app.getPath('downloads'), achados: string[] = [];
    for (const nome of await readdir(onde)) {
      if (!EXTENSAO_ACEITA.test(nome)) continue;
      const s = await stat(join(onde, nome)).catch(() => null);
      if (s?.isFile() && s.size > 0 && Math.max(s.birthtimeMs, s.ctimeMs) >= Number(desde)) achados.push(join(onde, nome));
    }
    return registrarFontes(achados);
  });
  ipcMain.handle('baixarLink', (_e, endereco) => baixar(endereco));
  ipcMain.handle('adicionar', async (_e, a: Adicao) => adicionar({ ...a, destino: await permitidaComoPasta(a.destino) }, fontes, (c) => shell.trashItem(c)));
  ipcMain.handle('novaVersao', async (_e, projeto, pedido: PedidoDeVersao) => novaVersao(await permitidaComoPasta(projeto), pedido, fontes, (c) => shell.trashItem(c)));
  ipcMain.handle('lerGuia', async (_e, caminho) => {
    const inteiro = permitidoDoTipo(caminho, 'guia');
    if ((await stat(inteiro)).size > TAMANHO_MAXIMO_DO_GUIA) throw new Error('Guia grande demais.');
    return readFile(inteiro, 'utf8');
  });
  ipcMain.handle('lerImagemDoGuia', async (_e, guia, endereco) => {
    // O endereço vem de dentro do guia: passa pela mesma conferência dos outros caminhos.
    const inteiro = permitido(resolve(dirname(permitidoDoTipo(guia, 'guia')), decodeURIComponent(String(endereco)))), tipo = IMAGENS[extname(inteiro).toLowerCase()];
    if (!tipo) throw new Error('Não é uma imagem.');
    return { bytes: await readFile(inteiro), tipo };
  });
  ipcMain.handle('abrirLink', (_e, endereco) => {
    const url = new URL(String(endereco));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Endereço não permitido.');
    return shell.openExternal(url.href);
  });
  ipcMain.handle('copiarCaminho', (_e, caminho) => clipboard.writeText(permitido(caminho)));
}

/** Os botões de minimizar e fechar, por cima do cabeçalho do programa. As cores são as de `estilo.css`. */
const botoesDaJanela = () => ({ height: 40, ...(nativeTheme.shouldUseDarkColors ? { color: '#161a19', symbolColor: '#e9edea' } : { color: '#f1f2f0', symbolColor: '#1d2321' }) });

function abrirJanela(): void {
  janela = new BrowserWindow({
    width: 1360, height: 900, minWidth: 420, minHeight: 480, autoHideMenuBar: true, show: false,
    titleBarStyle: 'hidden', titleBarOverlay: botoesDaJanela(), backgroundColor: botoesDaJanela().color,
    webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  janela.once('ready-to-show', () => janela?.show());
  // Uma pasta que estava fora do ar, como a de um pendrive, volta a ser vigiada quando o usuário volta ao programa.
  janela.on('focus', () => { if (vigias.length < dados.pastas.length) { vigiar(); avisarMudanca(); } });
  janela.on('closed', () => { janela = null; });
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', (e) => e.preventDefault());
  void janela.loadURL(enderecoDev ?? INICIO);
}

protocol.registerSchemesAsPrivileged([{ scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// No modo de desenvolvimento o app reinicia a cada edição, e a trava do anterior poderia impedir o novo de abrir.
if (!enderecoDev && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (janela?.isMinimized()) janela.restore();
    janela?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(async () => {
    protocol.handle(ESQUEMA, (pedido) => {
      const arquivo = resolve(tela, `.${decodeURIComponent(new URL(pedido.url).pathname)}`);
      return contem(tela, arquivo) ? net.fetch(pathToFileURL(arquivo).href) : new Response(null, { status: 404 });
    });
    dados = await Dados.abrir(app.getPath('userData'));
    registrarPedidos();
    cuidarDasAtualizacoes((a) => janela?.webContents.send('atualizou', a));
    abrirJanela();
    // No Mac, o sistema cuida das cores.
    if (process.platform !== 'darwin') nativeTheme.on('updated', () => janela?.setTitleBarOverlay(botoesDaJanela()));
    vigiar();
  });
}
