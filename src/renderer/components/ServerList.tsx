import React from 'react';
import type { DNSServer } from '../data/servers';
import { PING_THRESHOLD } from '../constants';

interface ServerWithPing extends DNSServer {
  ping: number | null;
}

interface ServerListProps {
  servers: ServerWithPing[];
  selectedServer: string;
  onSelectServer: (key: string) => void;
}

export const ServerList: React.FC<ServerListProps> = ({
  servers,
  selectedServer,
  onSelectServer,
}) => {
  const getPingClass = (ping: number | null): string => {
    if (ping === null) return 'unknown';
    if (ping < PING_THRESHOLD.GOOD) return 'good';
    if (ping < PING_THRESHOLD.MEDIUM) return 'medium';
    return 'bad';
  };

  return (
    <div className="server-list">
      {servers.map((server) => (
        <div
          key={server.key}
          className={`server-item ${selectedServer === server.key ? 'selected' : ''}`}
          onClick={() => onSelectServer(server.key)}
        >
          <div className="server-icon">
            <img 
              src={`./servers-icon/${server.avatar}`} 
              alt={server.name}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div className="server-info">
            <div className="server-name">{server.name}</div>
            <div className="server-ips">
              {server.ipv4servers[0]}
              {server.ipv6servers.length > 0 && ` / ${server.ipv6servers[0]}`}
            </div>
            {server.tags.length > 0 && (
              <div className="server-tags">
                {server.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="server-tag">{tag}</span>
                ))}
              </div>
            )}
          </div>
          <div className="server-ping">
            {server.ping !== null ? (
              <span className={`ping-badge ${getPingClass(server.ping)}`}>
                {server.ping}ms
              </span>
            ) : (
              <span className="ping-badge unknown">-</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
