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

export interface PingResult {
  host: string;
  time: number | null;
  error?: string;
}
