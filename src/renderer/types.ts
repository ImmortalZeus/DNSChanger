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

export interface ElectronAPI {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  isMaximized: () => Promise<boolean>;
  showNotification: (title: string, body: string) => Promise<boolean>;
  testDnsServer: (ip: string) => Promise<{ valid: boolean; ping?: number; error?: string }>;
  getNetworkInterfaces: () => Promise<NetworkInterface[]>;
  setDns: (
    interfaceName: string,
    server: DNSServerConfig,
    ipv4Enabled: boolean,
    ipv6Enabled: boolean
  ) => Promise<SetDnsResult>;
  clearDns: (
    interfaceName: string,
    ipv4Enabled: boolean,
    ipv6Enabled: boolean
  ) => Promise<ClearDnsResult>;
  pingServers: (servers: string[]) => Promise<Map<string, number | null>>;
  getAutoLaunch: () => Promise<boolean>;
  setAutoLaunch: (enabled: boolean) => Promise<{ success: boolean; error?: string }>;
  getAppInfo: () => Promise<{ name: string; version: string; author: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
