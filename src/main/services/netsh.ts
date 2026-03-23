import { exec } from 'child_process';
import { promisify } from 'util';
import type { NetworkInterface } from '../types';

const execAsync = promisify(exec);

export async function getNetworkInterfacesWithNetsh(): Promise<NetworkInterface[]> {
  try {
    const { stdout: showStdout } = await execAsync('netsh interface show interface', {
      encoding: 'utf-8',
      windowsHide: true,
    });

    const lines = showStdout.split('\n').filter((line) => line.trim());
    const interfaces: NetworkInterface[] = [];

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 4) continue;

      const adminState = parts[0];
      const state = parts[1];
      const name = parts.slice(3).join(' ');

      if (adminState !== 'Enabled' && adminState !== 'Disabled') continue;
      if (name.includes('Loopback') || name.includes('isatap') || name.includes('teredo')) continue;

      try {
        const { stdout: configStdout } = await execAsync(
          `netsh interface ip show config name="${name}"`,
          { encoding: 'utf-8', windowsHide: true }
        );

        const iface: NetworkInterface = {
          name,
          alias: name,
          macAddress: '',
          status: state === 'Connected' ? 'Connected' : 'Disconnected',
          ipv4Enabled: false,
          ipv6Enabled: false,
          ipv4Address: '',
          ipv6Address: '',
          dhcpEnabled: false,
          ipv4DnsServers: [],
          ipv6DnsServers: [],
        };

        const configLines = configStdout.split('\n');
        for (const configLine of configLines) {
          const lower = configLine.toLowerCase();

          if (lower.includes('dhcp enabled')) {
            iface.dhcpEnabled = lower.includes('yes');
          }

          const ipMatch = configLine.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
          if (ipMatch && !lower.includes('subnet') && !lower.includes('gateway') && !lower.includes('dns')) {
            iface.ipv4Address = ipMatch[1];
            iface.ipv4Enabled = true;
          }
        }

        try {
          const { stdout: dnsStdout } = await execAsync(
            `netsh interface ip show dns name="${name}"`,
            { encoding: 'utf-8', windowsHide: true }
          );

          const dnsLines = dnsStdout.split('\n');
          for (const dnsLine of dnsLines) {
            const ipMatch = dnsLine.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
            if (ipMatch) {
              const ip = ipMatch[1];
              if (!iface.ipv4DnsServers.includes(ip)) {
                iface.ipv4DnsServers.push(ip);
              }
            }
          }
        } catch { }

        try {
          const { stdout: ipv6DnsStdout } = await execAsync(
            `netsh interface ipv6 show dns name="${name}"`,
            { encoding: 'utf-8', windowsHide: true }
          );

          const dnsLines = ipv6DnsStdout.split('\n');
          for (const dnsLine of dnsLines) {
            const ipv6Match = dnsLine.match(/([0-9a-fA-F:]+)/);
            if (ipv6Match) {
              const ip = ipv6Match[1];
              if (ip.includes(':') && !ip.includes('::') && !iface.ipv6DnsServers.includes(ip)) {
                iface.ipv6DnsServers.push(ip);
              }
            }
          }
        } catch { }

        if (iface.ipv4Enabled || iface.ipv6Enabled || iface.ipv4DnsServers.length > 0) {
          interfaces.push(iface);
        }
      } catch (err) {
        continue;
      }
    }

    return interfaces;
  } catch (error) {
    throw new Error(`netsh failed: ${error}`);
  }
}
