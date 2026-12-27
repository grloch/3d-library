import { app, ipcMain } from 'electron';
import electronUpdater from 'electron-updater';
import type { Atualizacao } from '../shared/tipos';

const INTERVALO_MS = 4 * 60 * 60 * 1000;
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
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('download-progress', ({ percent }) => mudar({ estado: 'baixando', porcento: Math.round(percent) }));
  autoUpdater.on('update-downloaded', ({ version }) => mudar({ estado: 'pronta', versao: version }));
  // Sem internet não é um problema para o usuário: a próxima busca tenta de novo.
  autoUpdater.on('error', (erro) => { console.error('Atualização:', erro.message); if (atual.estado === 'baixando') mudar({ estado: 'nenhuma' }); });
  const procurar = (): void => { if (atual.estado === 'nenhuma') autoUpdater.checkForUpdates().catch(() => undefined); };
  procurar();
  setInterval(procurar, INTERVALO_MS);
}
