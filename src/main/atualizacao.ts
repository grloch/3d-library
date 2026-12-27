import { app, ipcMain } from 'electron';
import electronUpdater from 'electron-updater';
import type { Atualizacao, Procura } from '../shared/tipos';

const INTERVALO_MS = 4 * 60 * 60 * 1000;
/** Voltar para a janela também procura, mas não toda hora. */
const DESCANSO_MS = 15 * 60 * 1000;
const { autoUpdater } = electronUpdater;

/**
 * Baixa a versão nova em segundo plano. Quando ela fica pronta, a tela oferece reiniciar:
 * o app fecha, atualiza e abre de novo. Quem não clicar recebe a versão nova ao fechar.
 */
export function cuidarDasAtualizacoes(avisar: (a: Atualizacao) => void): void {
  let atual: Atualizacao = { estado: 'nenhuma' };
  const mudar = (a: Atualizacao): void => { atual = a; avisar(a); };
  ipcMain.handle('atualizacao', () => atual);
  ipcMain.handle('instalarAtualizacao', () => { if (atual.estado === 'pronta') autoUpdater.quitAndInstall(true, true); });
  let ultima = 0;
  const procurar = async (): Promise<Procura> => {
    if (!app.isPackaged) return 'ultima';
    if (atual.estado !== 'nenhuma') return 'nova';
    ultima = Date.now();
    try { return (await autoUpdater.checkForUpdates())?.isUpdateAvailable ? 'nova' : 'ultima'; } catch { return 'falhou'; }
  };
  ipcMain.handle('procurarAtualizacao', procurar);
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('download-progress', ({ percent }) => mudar({ estado: 'baixando', porcento: Math.round(percent) }));
  autoUpdater.on('update-downloaded', ({ version }) => mudar({ estado: 'pronta', versao: version }));
  // Sem internet não é um problema para o usuário: a próxima busca tenta de novo.
  autoUpdater.on('error', (erro) => { console.error('Atualização:', erro.message); if (atual.estado === 'baixando') mudar({ estado: 'nenhuma' }); });
  void procurar();
  setInterval(() => void procurar(), INTERVALO_MS);
  // Clicar no ícone com o programa já aberto só traz a janela para a frente.
  app.on('browser-window-focus', () => { if (Date.now() - ultima > DESCANSO_MS) void procurar(); });
}
