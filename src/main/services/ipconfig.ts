import { exec } from 'child_process';
import { promisify } from 'util';
import type { NetworkInterface } from '../types';

const execAsync = promisify(exec);

function isAdapterHeader(trimmedLine: string): boolean {
  const prefixes = [
    'Ethernet adapter ',
    'Wireless LAN adapter ',
    'Wi-Fi adapter ',
    'Local Area Connection adapter ',
    'VPN adapter ',
    'Broadband adapter ',
    'Unknown adapter ',
  ];
  return prefixes.some(prefix => trimmedLine.startsWith(prefix));
}

function extractInterfaceName(trimmedLine: string): string | null {
  const prefixes = [
    'Ethernet adapter ',
    'Wireless LAN adapter ',
    'Wi-Fi adapter ',
    'Local Area Connection adapter ',
    'VPN adapter ',
    'Broadband adapter ',
    'Unknown adapter ',
  ];
  
  for (const prefix of prefixes) {
    if (trimmedLine.startsWith(prefix)) {
      return trimmedLine.substring(prefix.length);
    }
  }
  return null;
}

export async function getNetworkInterfacesWithIpconfig(): Promise<NetworkInterface[]> {
  try {
    const { stdout } = await execAsync('ipconfig /all', {
      encoding: 'utf-8',
      windowsHide: true,
    });

    const interfaces: NetworkInterface[] = [];
    const lines = stdout.split('\n');

    let currentIface: NetworkInterface | null = null;
    let pendingDnsServers: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      if (trimmedLine === '') {
        if (currentIface && currentIface.ipv4DnsServers.length === 0 && pendingDnsServers.length > 0) {
          currentIface.ipv4DnsServers = [...pendingDnsServers];
        }
        pendingDnsServers = [];
        continue;
      }

      if (trimmedLine.endsWith(':') && !trimmedLine.includes('.') && isAdapterHeader(trimmedLine)) {
        if (currentIface) {
          if (currentIface.ipv4DnsServers.length === 0 && pendingDnsServers.length > 0) {
            currentIface.ipv4DnsServers = [...pendingDnsServers];
          }
          if (currentIface.ipv4Enabled || currentIface.ipv6Enabled) {
            interfaces.push(currentIface);
          }
        }

        const name = trimmedLine.slice(0, -1).trim();
        const interfaceName = extractInterfaceName(name);

        if (interfaceName) {
          currentIface = {
            name: interfaceName,
            alias: interfaceName,
            macAddress: '',
            status: 'Connected',
            ipv4Enabled: false,
            ipv6Enabled: false,
            ipv4Address: '',
            ipv6Address: '',
            dhcpEnabled: false,
            ipv4DnsServers: [],
            ipv6DnsServers: [],
          };
          pendingDnsServers = [];
        }
        continue;
      }

      if (!currentIface) continue;

      const lowerLine = trimmedLine.toLowerCase();

      if (lowerLine.includes('physical address')) {
        const macMatch = trimmedLine.match(/([0-9a-fA-F]{2}[-:]){5}[0-9a-fA-F]{2}/);
        if (macMatch) {
          currentIface.macAddress = macMatch[0].replace(/-/g, ':').toUpperCase();
        }
        continue;
      }

      if (lowerLine.includes('dhcp enabled')) {
        currentIface.dhcpEnabled = lowerLine.includes('yes');
        continue;
      }

      if (lowerLine.includes('ipv4 address')) {
        const ipv4Match = trimmedLine.match(/IPv4 Address[\. ]+:\s*(\d+\.\d+\.\d+\.\d+)/);
        if (ipv4Match) {
          currentIface.ipv4Address = ipv4Match[1];
          currentIface.ipv4Enabled = true;
        }
        continue;
      }

      if (lowerLine.includes('ipv6 address') && !lowerLine.includes('link-local')) {
        const ipv6Match = trimmedLine.match(/IPv6 Address[\. ]+:\s*([0-9a-fA-F:]+)/);
        if (ipv6Match) {
          const ipv6 = ipv6Match[1].split('(')[0].trim();
          if (!ipv6.startsWith('fe80')) {
            currentIface.ipv6Address = ipv6;
            currentIface.ipv6Enabled = true;
          }
        }
        continue;
      }

      if (lowerLine.includes('dns servers')) {
        const dnsMatch = trimmedLine.match(/DNS Servers[\.\s]*:\s*(.+)/i);
        if (dnsMatch) {
          const dnsValue = dnsMatch[1].trim();
          if (dnsValue && !dnsValue.includes('::')) {
            const dnsParts = dnsValue.split(/\s+/);
            for (const dns of dnsParts) {
              if (/^\d+\.\d+\.\d+\.\d+$/.test(dns)) {
                if (!currentIface.ipv4DnsServers.includes(dns)) {
                  currentIface.ipv4DnsServers.push(dns);
                }
              }
            }
          }
        }
        pendingDnsServers = [];
        continue;
      }

      if (trimmedLine.match(/^\d+\.\d+\.\d+\.\d+$/)) {
        const dns = trimmedLine;
        if (!currentIface.ipv4DnsServers.includes(dns) && !pendingDnsServers.includes(dns)) {
          pendingDnsServers.push(dns);
        }
      }
    }

    if (currentIface) {
      if (currentIface.ipv4DnsServers.length === 0 && pendingDnsServers.length > 0) {
        currentIface.ipv4DnsServers = [...pendingDnsServers];
      }
      if (currentIface.ipv4Enabled || currentIface.ipv6Enabled) {
        interfaces.push(currentIface);
      }
    }

    return interfaces;
  } catch (error) {
    throw new Error(`ipconfig failed: ${error}`);
  }
}
