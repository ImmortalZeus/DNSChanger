declare module 'network' {
  export interface InterfaceInfo {
    name: string;
    ip_address: string | null;
    mac_address: string | null;
    vendor: string | null;
    model: string | null;
    type: string | null;
    netmask: string | null;
    gateway_ip: string | null;
    internal: boolean;
  }

  export function get_active_interface(callback: (err: Error | null, info?: InterfaceInfo) => void): void;
  export function get_interfaces_list(callback: (err: Error | null, list?: InterfaceInfo[]) => void): void;
  export function get_public_ip(callback: (err: Error | null, ip?: string) => void): void;
  export function get_private_ip(callback: (err: Error | null, ip?: string) => void): void;
  export function get_gateway_ip(callback: (err: Error | null, ip?: string) => void): void;
  export function mac_address_for(ip: string, callback: (err: Error | null, mac?: string) => void): void;
  export function gateway_ip_for(ip: string, callback: (err: Error | null, ip?: string) => void): void;
}
