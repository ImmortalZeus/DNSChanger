import { exec } from 'child_process';
import { promisify } from 'util';
import type { NetworkInterface } from '../types';

const execAsync = promisify(exec);

export async function getNetworkInterfacesWithPowerShell(): Promise<NetworkInterface[]> {
  try {
    const fs = await import('fs');
    const os = await import('os');
    const path = await import('path');

    const scriptPath = path.join(os.tmpdir(), `dns-changer-ps-${Date.now()}.ps1`);
    const script = `
$ErrorActionPreference = 'SilentlyContinue'
$adapters = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -or $_.Status -eq 'Disconnected' }
$results = @()
foreach ($adapter in $adapters) {
  $ipv4Config = Get-NetIPAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4 | Select-Object -First 1
  $ipv6Config = Get-NetIPAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv6 | Where-Object { $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1
  $ipv4Dns = @(Get-DnsClientServerAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4 | Select-Object -ExpandProperty ServerAddresses)
  $ipv6Dns = @(Get-DnsClientServerAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv6 | Select-Object -ExpandProperty ServerAddresses)
  $dhcp = (Get-NetIPConfiguration -InterfaceIndex $adapter.InterfaceIndex).IPv4DHCP
  $result = @{
    Name = $adapter.Name
    Alias = $adapter.InterfaceAlias
    Status = if ($adapter.Status -eq 'Up') { 'Connected' } else { 'Disconnected' }
    MacAddress = $adapter.MacAddress
    Ipv4Enabled = ($ipv4Config -ne $null)
    Ipv6Enabled = ($ipv6Config -ne $null)
    Ipv4Address = if ($ipv4Config) { $ipv4Config.IPAddress } else { '' }
    Ipv6Address = if ($ipv6Config) { $ipv6Config.IPAddress } else { '' }
    DhcpEnabled = ($dhcp -ne $null)
    Ipv4DnsServers = $ipv4Dns
    Ipv6DnsServers = $ipv6Dns
  }
  $results += $result
}
$results | ConvertTo-Json -Compress
`;

    try {
      fs.writeFileSync(scriptPath, script, 'utf8');

      const { stdout } = await execAsync(
        `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`,
        { encoding: 'utf-8', windowsHide: true, maxBuffer: 1024 * 1024 }
      );

      try {
        fs.unlinkSync(scriptPath);
      } catch { }

      if (!stdout.trim()) {
        throw new Error('No output from PowerShell');
      }

      const parsed = JSON.parse(stdout.trim());
      const interfacesArray = Array.isArray(parsed) ? parsed : [parsed];

      return interfacesArray.map((iface: any) => ({
        name: iface.Name,
        alias: iface.Alias || iface.Name,
        macAddress: iface.MacAddress || '',
        status: iface.Status || 'Unknown',
        ipv4Enabled: iface.Ipv4Enabled || false,
        ipv6Enabled: iface.Ipv6Enabled || false,
        ipv4Address: iface.Ipv4Address || '',
        ipv6Address: iface.Ipv6Address || '',
        dhcpEnabled: iface.DhcpEnabled || false,
        ipv4DnsServers: Array.isArray(iface.Ipv4DnsServers) ? iface.Ipv4DnsServers : [],
        ipv6DnsServers: Array.isArray(iface.Ipv6DnsServers) ? iface.Ipv6DnsServers : [],
      }));
    } catch (execError) {
      try {
        fs.unlinkSync(scriptPath);
      } catch { }
      throw execError;
    }
  } catch (error) {
    throw new Error(`PowerShell failed: ${error}`);
  }
}
