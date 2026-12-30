import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { Api, Atualizacao } from '../shared/tipos';

const api: Api = {
  preferencias: () => ipcRenderer.invoke('preferencias'),
  mudarIdioma: (idioma) => ipcRenderer.invoke('mudarIdioma', idioma),
  mudarOrdem: (ordem) => ipcRenderer.invoke('mudarOrdem', ordem),
  mudarMateriais: (nomes) => ipcRenderer.invoke('mudarMateriais', nomes),
  mudarFabricantes: (nomes) => ipcRenderer.invoke('mudarFabricantes', nomes),
  mudarMarcas: (marcas) => ipcRenderer.invoke('mudarMarcas', marcas),
  mudarFila: (fila) => ipcRenderer.invoke('mudarFila', fila),
  procurarAtualizacao: () => ipcRenderer.invoke('procurarAtualizacao'),
  listar: () => ipcRenderer.invoke('listar'),
  escolherPastas: (titulo) => ipcRenderer.invoke('escolherPastas', titulo),
  removerPasta: (caminho) => ipcRenderer.invoke('removerPasta', caminho),
  mudarTags: (caminho, mudanca) => ipcRenderer.invoke('mudarTags', caminho, mudanca),
  editarProjeto: (caminho, edicao) => ipcRenderer.invoke('editarProjeto', caminho, edicao),
  editarPasta: (caminho, edicao) => ipcRenderer.invoke('editarPasta', caminho, edicao),
  moverProjeto: (caminho, destino, novaPasta) => ipcRenderer.invoke('moverProjeto', caminho, destino, novaPasta),
  escolherFontes: (tipo) => ipcRenderer.invoke('escolherFontes', tipo),
  receberFontes: (arquivos) => ipcRenderer.invoke('receberFontes', arquivos.map((a) => webUtils.getPathForFile(a))),
  novosDownloads: (desde) => ipcRenderer.invoke('novosDownloads', desde),
  baixarLink: (endereco) => ipcRenderer.invoke('baixarLink', endereco),
  adicionar: (adicao) => ipcRenderer.invoke('adicionar', adicao),
  novaVersao: (projeto, pedido) => ipcRenderer.invoke('novaVersao', projeto, pedido),
  exportarTags: (titulo) => ipcRenderer.invoke('exportarTags', titulo),
  importarTags: (titulo) => ipcRenderer.invoke('importarTags', titulo),
  mudarPaletas: (paletas) => ipcRenderer.invoke('mudarPaletas', paletas),
  abrirAmostra: (pedidos) => ipcRenderer.invoke('abrirAmostra', pedidos),
  lerModelo: (caminho) => ipcRenderer.invoke('lerModelo', caminho),
  lerCapa: (caminho) => ipcRenderer.invoke('lerCapa', caminho),
  gravarCapa: (caminho, png) => ipcRenderer.invoke('gravarCapa', caminho, png),
  abrirPasta: (caminho) => ipcRenderer.invoke('abrirPasta', caminho),
  abrirModelo: (caminho) => ipcRenderer.invoke('abrirModelo', caminho),
  abrirDocumento: (caminho) => ipcRenderer.invoke('abrirDocumento', caminho),
  lerGuia: (caminho) => ipcRenderer.invoke('lerGuia', caminho),
  lerImagemDoGuia: (guia, endereco) => ipcRenderer.invoke('lerImagemDoGuia', guia, endereco),
  abrirLink: (endereco) => ipcRenderer.invoke('abrirLink', endereco),
  copiarCaminho: (caminho) => ipcRenderer.invoke('copiarCaminho', caminho),
  atualizacao: () => ipcRenderer.invoke('atualizacao'),
  instalarAtualizacao: () => ipcRenderer.invoke('instalarAtualizacao'),
  aoAtualizar: (avisar) => {
    const ouvir = (_e: unknown, a: Atualizacao): void => avisar(a);
    ipcRenderer.on('atualizou', ouvir);
    return () => ipcRenderer.off('atualizou', ouvir);
  },
  aoMudar: (avisar) => {
    const ouvir = (): void => avisar();
    ipcRenderer.on('mudou', ouvir);
    return () => ipcRenderer.off('mudou', ouvir);
  },
};

contextBridge.exposeInMainWorld('api', api);
