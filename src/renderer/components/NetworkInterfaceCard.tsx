import React from 'react';
import type { NetworkInterface } from '../types';

interface NetworkInterfaceCardProps {
  interfaces: NetworkInterface[];
  selectedInterface: string;
  onInterfaceChange: (alias: string) => void;
  disabled?: boolean;
}

export const NetworkInterfaceCard: React.FC<NetworkInterfaceCardProps> = ({
  interfaces,
  selectedInterface,
  onInterfaceChange,
  disabled = false
}) => {
  const selectedIface = interfaces.find((i) => i.alias === selectedInterface);

  return (
    <div className="card interface-card">
      <div className="card-header">
        <h2>Network Interface</h2>
        <select
          value={selectedInterface}
          onChange={(e) => onInterfaceChange(e.target.value)}
          className="interface-select"
          disabled={disabled}
        >
          <option value="all">All Interfaces</option>
          {interfaces.map((iface) => (
            <option key={iface.alias} value={iface.alias}>
              {iface.alias}
              {!iface.ipv4Enabled && !iface.ipv6Enabled && ' (disabled)'}
              {iface.ipv4Enabled && !iface.ipv6Enabled && ' (IPv4)'}
              {!iface.ipv4Enabled && iface.ipv6Enabled && ' (IPv6)'}
            </option>
          ))}
        </select>
      </div>

      <div className="interface-details-wrapper" key={selectedInterface}>
        {selectedInterface === 'all' && interfaces.length > 0 && (
          <div className="interface-summary">
            {interfaces.length} connected interface{interfaces.length > 1 ? 's' : ''}
          </div>
        )}

        {selectedInterface !== 'all' && selectedIface && (
          <div className="interface-details">
            {selectedIface.ipv4Enabled && (
              <div className="detail-row">
                <span className="detail-label">IPv4</span>
                <span className="detail-value">{selectedIface.ipv4Address || 'N/A'}</span>
              </div>
            )}
            {selectedIface.ipv6Enabled && (
              <div className="detail-row">
                <span className="detail-label">IPv6</span>
                <span className="detail-value">{selectedIface.ipv6Address || 'N/A'}</span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">DHCP</span>
              <span className="detail-value">{selectedIface.dhcpEnabled ? 'Yes' : 'Static'}</span>
            </div>
            {selectedIface.ipv4Enabled && selectedIface.ipv4DnsServers.length > 0 && (
              <div className="detail-row">
                <span className="detail-label">IPv4 DNS</span>
                <span className="detail-value dns-ipv4">
                  {selectedIface.dhcpEnabled && <span className="tag-default">(Default)</span>}
                  {selectedIface.ipv4DnsServers.join(', ')}
                </span>
              </div>
            )}
            {selectedIface.ipv6Enabled && selectedIface.ipv6DnsServers.length > 0 && (
              <div className="detail-row">
                <span className="detail-label">IPv6 DNS</span>
                <span className="detail-value dns-ipv6">
                  {selectedIface.dhcpEnabled && <span className="tag-default">(Default)</span>}
                  {selectedIface.ipv6DnsServers.join(', ')}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
