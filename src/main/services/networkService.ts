import type { NetworkInterface, DNSServerConfig, SetDnsResult, ClearDnsResult, PingResult } from '../types';
import { getNetworkInterfacesWithIpconfig } from './ipconfig';
import { getNetworkInterfacesWithNetsh } from './netsh';
import { getNetworkInterfacesWithPowerShell } from './powershell';
import { getNetworkInterfacesWithNetwork } from './networkPkg';
import { exec } from 'child_process';
import { promisify } from 'util';
import log from 'electron-log';

const execAsync = promisify(exec);

async function supplementDnsWithPowerShell(interfaces: NetworkInterface[]): Promise<NetworkInterface[]> {
  try {
    const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$adapters = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' }
$results = @{}
foreach ($adapter in $adapters) {
  $ipv4DnsConfig = Get-DnsClientServerAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4
  $ipv6DnsConfig = Get-DnsClientServerAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv6
  $ipv4Dns = @()
  $ipv6Dns = @()
  if ($ipv4DnsConfig) {
    $ipv4Dns = @($ipv4DnsConfig.ServerAddresses)
  }
  if ($ipv6DnsConfig) {
    $ipv6Dns = @($ipv6DnsConfig.ServerAddresses)
  }
  $alias = $adapter.InterfaceAlias
  $ipv4DhcpDns = $false
  $netshOutput = netsh interface ip show dns $alias
  if ($netshOutput -match 'through DHCP') {
    $ipv4DhcpDns = $true
  } elseif ($ipv4Dns.Count -eq 0) {
    $ipv4DhcpDns = $true
  }
  $ipv4Config = Get-NetIPAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1
  $ipv6Config = Get-NetIPAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv6 -ErrorAction SilentlyContinue | Where-Object { $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1
  $results[$alias] = @{
    Ipv4Dns = $ipv4Dns
    Ipv6Dns = $ipv6Dns
    Dhcp = $ipv4DhcpDns
    Ipv4Enabled = ($ipv4Config -ne $null)
    Ipv6Enabled = ($ipv6Config -ne $null)
    Ipv4Address = if ($ipv4Config) { $ipv4Config.IPAddress } else { '' }
    Ipv6Address = if ($ipv6Config) { $ipv6Config.IPAddress } else { '' }
  }
}
$results | ConvertTo-Json -Compress
`;

    const fs = await import('fs');
    const os = await import('os');
    const path = await import('path');

    const scriptPath = path.join(os.tmpdir(), `dns-changer-sup-${Date.now()}.ps1`);
    fs.writeFileSync(scriptPath, psScript, 'utf8');

    const { stdout } = await execAsync(
      `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { encoding: 'utf-8', windowsHide: true, maxBuffer: 1024 * 1024 }
    );

    try { fs.unlinkSync(scriptPath); } catch { }

    if (!stdout.trim()) return interfaces;

    const dnsInfo = JSON.parse(stdout.trim());

    for (const iface of interfaces) {
      if (dnsInfo[iface.alias]) {
        const info = dnsInfo[iface.alias];
        iface.ipv4DnsServers = info.Ipv4Dns || [];
        iface.ipv6DnsServers = info.Ipv6Dns || [];
        iface.dhcpEnabled = info.Dhcp || false;
        iface.ipv4Enabled = info.Ipv4Enabled || iface.ipv4Enabled;
        iface.ipv6Enabled = info.Ipv6Enabled || false;
        if (info.Ipv4Address) iface.ipv4Address = info.Ipv4Address;
        if (info.Ipv6Address) iface.ipv6Address = info.Ipv6Address;
      }
    }
  } catch (error) {
    log.warn('Failed to supplement DNS info with PowerShell:', error);
  }

  return interfaces;
}

export async function getNetworkInterfaces(): Promise<NetworkInterface[]> {
  const methods = [
    { name: 'network-pkg', fn: getNetworkInterfacesWithNetwork },
    { name: 'powershell', fn: getNetworkInterfacesWithPowerShell },
    { name: 'ipconfig', fn: getNetworkInterfacesWithIpconfig },
    { name: 'netsh', fn: getNetworkInterfacesWithNetsh },
  ];

  for (const method of methods) {
    try {
      log.info(`Trying network detection method: ${method.name}`);
      let result = await method.fn();
      
      if (result.length > 0) {
        if (method.name !== 'powershell') {
          result = await supplementDnsWithPowerShell(result);
        }
        log.info(`Successfully got ${result.length} interfaces using ${method.name}`);
        return result;
      }
    } catch (error) {
      log.warn(`${method.name} failed:`, error);
    }
  }

  log.error('All network detection methods failed');
  return [];
}

export async function setDns(
  interfaceAlias: string,
  server: DNSServerConfig,
  ipv4Enabled: boolean,
  ipv6Enabled: boolean
): Promise<SetDnsResult> {
  try {
    const results: string[] = [];

    if (ipv4Enabled && server.ipv4servers.length > 0) {
      try {
        await execAsync(
          `netsh interface ip set dns name="${interfaceAlias}" source=static addr=${server.ipv4servers[0]} validate=no`,
          { windowsHide: true }
        );
        results.push(`IPv4 DNS: ${server.ipv4servers.join(', ')}`);

        if (server.ipv4servers.length > 1) {
          for (let i = 1; i < server.ipv4servers.length; i++) {
            try {
              await execAsync(
                `netsh interface ip add dns name="${interfaceAlias}" addr=${server.ipv4servers[i]} index=${i + 1} validate=no`,
                { windowsHide: true }
              );
            } catch (e) {
              log.warn(`Failed to add IPv4 DNS ${server.ipv4servers[i]}:`, e);
            }
          }
        }
      } catch (e) {
        const errorStr = String(e);
        log.error(`Failed to set IPv4 DNS on ${interfaceAlias}:`, e);
        if (errorStr.includes('elevation') || errorStr.includes('administrator')) {
          return { success: false, message: 'Admin required: Please run the app as Administrator' };
        }
        return { success: false, message: `Failed to set IPv4 DNS: ${e}` };
      }
    }

    if (ipv6Enabled && server.ipv6servers.length > 0) {
      try {
        await execAsync(
          `netsh interface ipv6 set dns name="${interfaceAlias}" source=static addr=${server.ipv6servers[0]} validate=no`,
          { windowsHide: true }
        );
        results.push(`IPv6 DNS: ${server.ipv6servers.join(', ')}`);

        if (server.ipv6servers.length > 1) {
          for (let i = 1; i < server.ipv6servers.length; i++) {
            try {
              await execAsync(
                `netsh interface ipv6 add dns name="${interfaceAlias}" addr=${server.ipv6servers[i]} index=${i + 1} validate=no`,
                { windowsHide: true }
              );
            } catch (e) {
              log.warn(`Failed to add IPv6 DNS ${server.ipv6servers[i]}:`, e);
            }
          }
        }
      } catch (e) {
        const errorStr = String(e);
        log.error(`Failed to set IPv6 DNS on ${interfaceAlias}:`, e);
        if (errorStr.includes('elevation') || errorStr.includes('administrator')) {
          return { success: false, message: 'Admin required: Please run the app as Administrator' };
        }
        return { success: false, message: `Failed to set IPv6 DNS: ${e}` };
      }
    }

    if (results.length === 0) {
      return {
        success: false,
        message: `No DNS configured. Interface may have IPv4/IPv6 disabled.`,
      };
    }

    log.info(`DNS set on ${interfaceAlias}: ${results.join('; ')}`);
    return { success: true, message: results.join('; ') };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log.error(`Error setting DNS on ${interfaceAlias}:`, error);
    if (errorMessage.includes('elevation') || errorMessage.includes('administrator')) {
      return { success: false, message: 'Admin required: Please run the app as Administrator' };
    }
    return { success: false, message: `Error: ${errorMessage}` };
  }
}

export async function clearDns(
  interfaceAlias: string,
  ipv4Enabled: boolean,
  ipv6Enabled: boolean
): Promise<ClearDnsResult> {
  try {
    const results: string[] = [];

    if (ipv4Enabled) {
      try {
        await execAsync(
          `netsh interface ip set dns name="${interfaceAlias}" source=dhcp`,
          { windowsHide: true }
        );
        results.push('IPv4 DNS: DHCP');
      } catch (e) {
        const errorStr = String(e);
        log.error(`Failed to clear IPv4 DNS on ${interfaceAlias}:`, e);
        if (errorStr.includes('elevation') || errorStr.includes('administrator')) {
          return { success: false, message: 'Admin required: Please run the app as Administrator' };
        }
        return { success: false, message: `Failed to clear IPv4 DNS: ${e}` };
      }
    }

    if (ipv6Enabled) {
      try {
        await execAsync(
          `netsh interface ipv6 set dns name="${interfaceAlias}" source=dhcp`,
          { windowsHide: true }
        );
        results.push('IPv6 DNS: DHCP');
      } catch (e) {
        const errorStr = String(e);
        log.error(`Failed to clear IPv6 DNS on ${interfaceAlias}:`, e);
        if (errorStr.includes('elevation') || errorStr.includes('administrator')) {
          return { success: false, message: 'Admin required: Please run the app as Administrator' };
        }
        return { success: false, message: `Failed to clear IPv6 DNS: ${e}` };
      }
    }

    if (results.length === 0) {
      return {
        success: false,
        message: 'No DNS cleared. Interface may have IPv4/IPv6 disabled.',
      };
    }

    log.info(`DNS cleared on ${interfaceAlias}: ${results.join('; ')}`);
    return { success: true, message: results.join('; ') };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    log.error(`Error clearing DNS on ${interfaceAlias}:`, error);
    if (errorMessage.includes('elevation') || errorMessage.includes('administrator')) {
      return { success: false, message: 'Admin required: Please run the app as Administrator' };
    }
    return { success: false, message: `Error: ${errorMessage}` };
  }
}

export async function pingHost(host: string): Promise<PingResult> {
  return new Promise((resolve) => {
    const startTime = Date.now();

    const { spawn } = require('child_process');
    const proc = spawn('ping', ['-n', '1', '-w', '1000', host], {
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout?.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr?.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on('close', (code: number | null) => {
      const endTime = Date.now();
      const latency = endTime - startTime;

      if (code === 0) {
        const timeMatch = stdout.match(/time[=<](\d+)ms/i) || stdout.match(/(\d+)ms/);
        if (timeMatch) {
          resolve({ host, time: parseInt(timeMatch[1], 10) });
        } else {
          resolve({ host, time: latency });
        }
      } else {
        resolve({ host, time: null, error: 'Request timed out' });
      }
    });

    proc.on('error', (err: Error) => {
      resolve({ host, time: null, error: err.message });
    });

    setTimeout(() => {
      proc.kill();
      resolve({ host, time: null, error: 'Request timed out' });
    }, 3000);
  });
}

export async function pingDnsServers(servers: string[]): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  const pingPromises = servers.map(async (server) => {
    const result = await pingHost(server);
    results.set(server, result.time);
    return result;
  });

  await Promise.all(pingPromises);
  return results;
}
