import * as network from 'network';
import type { NetworkInterface } from '../types';

process.noDeprecation = true;

function promisify<T>(fn: (callback: (err: Error | null, result?: T) => void) => void): () => Promise<T> {
  return () => new Promise((resolve, reject) => {
    fn((err, result) => {
      if (err) reject(err);
      else resolve(result as T);
    });
  });
}

export async function getNetworkInterfacesWithNetwork(): Promise<NetworkInterface[]> {
  try {
    const getInterfacesList = promisify<network.InterfaceInfo[]>(network.get_interfaces_list);
    const interfaces = await getInterfacesList();

    const result: NetworkInterface[] = [];

    for (const iface of interfaces) {
      if (!iface.ip_address && !iface.mac_address) continue;

      const networkInterface: NetworkInterface = {
        name: iface.name,
        alias: iface.name,
        macAddress: iface.mac_address || '',
        status: iface.ip_address ? 'Connected' : 'Disconnected',
        ipv4Enabled: !!iface.ip_address,
        ipv6Enabled: false,
        ipv4Address: iface.ip_address || '',
        ipv6Address: '',
        dhcpEnabled: false,
        ipv4DnsServers: [],
        ipv6DnsServers: [],
      };

      result.push(networkInterface);
    }

    return result;
  } catch (error) {
    throw new Error(`network package failed: ${error}`);
  }
}
