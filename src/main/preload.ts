import { contextBridge, ipcRenderer } from 'electron';

export interface NetworkInterface {
  name: string;
  alias: string;
  macAddress: string;
  status: string;
  ipv4Enabled: boolean;
  ipv6Enabled: boolean;
  ipv4Address: string;
  ipv6Address: string;
  dhcpEnabled: boolean;
  ipv4DnsServers: string[];
  ipv6DnsServers: string[];
}

export interface DNSServerConfig {
  key: string;
  ipv4servers: string[];
  ipv6servers: string[];
}

export interface SetDnsResult {
  success: boolean;
  message: string;
}

export interface ClearDnsResult {
  success: boolean;
  message: string;
}

const electronAPI = {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  showNotification: (title: string, body: string) => ipcRenderer.invoke('show-notification', { title, body }),

  getNetworkInterfaces: (): Promise<NetworkInterface[]> => {
    return ipcRenderer.invoke('get-network-interfaces');
  },

  setDns: (
    interfaceAlias: string,
    server: DNSServerConfig,
    ipv4Enabled: boolean,
    ipv6Enabled: boolean
  ): Promise<SetDnsResult> => {
    return ipcRenderer.invoke('set-dns', {
      interfaceAlias,
      server,
      ipv4Enabled,
      ipv6Enabled,
    });
  },

  clearDns: (
    interfaceAlias: string,
    ipv4Enabled: boolean,
    ipv6Enabled: boolean
  ): Promise<ClearDnsResult> => {
    return ipcRenderer.invoke('clear-dns', {
      interfaceAlias,
      ipv4Enabled,
      ipv6Enabled,
    });
  },

  pingServers: (servers: string[]): Promise<Map<string, number | null>> => {
    return ipcRenderer.invoke('ping-servers', servers);
  },

  testDnsServer: (ip: string): Promise<{ valid: boolean; ping?: number; error?: string }> => {
    return ipcRenderer.invoke('test-dns-server', ip);
  },

  getAutoLaunch: (): Promise<boolean> => {
    return ipcRenderer.invoke('get-auto-launch');
  },

  setAutoLaunch: (enabled: boolean): Promise<{ success: boolean; error?: string }> => {
    return ipcRenderer.invoke('set-auto-launch', enabled);
  },

  getAppInfo: (): Promise<{ name: string; version: string; author: string }> => {
    return ipcRenderer.invoke('get-app-info');
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

export type ElectronAPI = typeof electronAPI;
