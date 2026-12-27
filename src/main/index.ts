import { createHash } from 'node:crypto';
import { type FSWatcher, watch } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, clipboard, dialog, ipcMain, net, protocol, shell } from 'electron';
import { ehIdioma } from '../shared/idiomas';
import { type Biblioteca, ehOrdem, type Importacao, type MudancaDeTags, type Preferencias, type TipoArquivo } from '../shared/tipos';
import { cuidarDasAtualizacoes } from './atualizacao';
import { Dados } from './dados';
import { contem, juntarPastas } from './pastas';
import { ignorada, medir, tipoDe, varrer } from './varredura';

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

async function abrir(inteiro: string): Promise<void> {
  const erro = await shell.openPath(inteiro);
  if (erro) throw new Error(erro);
}

async function listar(): Promise<Biblioteca> {
  const lidas = await Promise.all(dados.pastas.map(async (caminho) => {
    const disponivel = await stat(caminho).then((s) => s.isDirectory(), () => false);
    return { pasta: { caminho, nome: basename(caminho) || caminho, disponivel }, projetos: disponivel ? await varrer(caminho) : [] };
  }));
  const projetos = lidas.flatMap((l) => l.projetos), modelos = projetos.flatMap((p) => p.versoes.flatMap((v) => v.arquivos.filter((a) => a.tipo === 'modelo')));
  await dados.etiquetar(modelos);
  return { pastas: lidas.map((l) => l.pasta), projetos };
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
  ipcMain.handle('preferencias', (): Preferencias => ({ idioma: dados.idioma, ordem: dados.ordem, idiomasDoSistema: app.getPreferredSystemLanguages(), versao: app.getVersion() }));
  ipcMain.handle('mudarIdioma', (_e, idioma) => dados.mudar({ idioma: ehIdioma(idioma) ? idioma : 'auto' }));
  ipcMain.handle('mudarOrdem', (_e, ordem) => dados.mudar({ ordem: ehOrdem(ordem) ? ordem : 'nome' }));
  ipcMain.handle('listar', listar);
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

function abrirJanela(): void {
  janela = new BrowserWindow({
    width: 1360, height: 900, minWidth: 420, minHeight: 480, autoHideMenuBar: true, show: false,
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
    vigiar();
  });
}
