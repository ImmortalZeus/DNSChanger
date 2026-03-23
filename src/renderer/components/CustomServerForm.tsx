import React from 'react';

interface CustomServerFormProps {
  ipv4Enabled: boolean;
  ipv6Enabled: boolean;
  ipv4Primary: string;
  ipv4Alternate: string;
  ipv6Primary: string;
  ipv6Alternate: string;
  onIpv4EnabledChange: (enabled: boolean) => void;
  onIpv6EnabledChange: (enabled: boolean) => void;
  onIpv4PrimaryChange: (value: string) => void;
  onIpv4AlternateChange: (value: string) => void;
  onIpv6PrimaryChange: (value: string) => void;
  onIpv6AlternateChange: (value: string) => void;
}

export const CustomServerForm: React.FC<CustomServerFormProps> = ({
  ipv4Enabled,
  ipv6Enabled,
  ipv4Primary,
  ipv4Alternate,
  ipv6Primary,
  ipv6Alternate,
  onIpv4EnabledChange,
  onIpv6EnabledChange,
  onIpv4PrimaryChange,
  onIpv4AlternateChange,
  onIpv6PrimaryChange,
  onIpv6AlternateChange
}) => {
  return (
    <div className="custom-server-form">
      <div className="form-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={ipv4Enabled}
            onChange={(e) => onIpv4EnabledChange(e.target.checked)}
          />
          <span className="checkbox-custom"></span>
          Use IPv4
        </label>
        {ipv4Enabled && (
          <div className="dns-inputs-stack">
            <div className="dns-input-row">
              <span className="dns-label">Preferred</span>
              <input
                type="text"
                className="dns-input"
                placeholder="e.g., 1.1.1.1"
                value={ipv4Primary}
                onChange={(e) => onIpv4PrimaryChange(e.target.value)}
              />
            </div>
            <div className="dns-input-row">
              <span className="dns-label">Alternate</span>
              <input
                type="text"
                className="dns-input"
                placeholder="Optional"
                value={ipv4Alternate}
                onChange={(e) => onIpv4AlternateChange(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>
      <div className="form-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={ipv6Enabled}
            onChange={(e) => onIpv6EnabledChange(e.target.checked)}
          />
          <span className="checkbox-custom"></span>
          Use IPv6
        </label>
        {ipv6Enabled && (
          <div className="dns-inputs-stack">
            <div className="dns-input-row">
              <span className="dns-label">Preferred</span>
              <input
                type="text"
                className="dns-input"
                placeholder="e.g., 2606:4700:4700::1111"
                value={ipv6Primary}
                onChange={(e) => onIpv6PrimaryChange(e.target.value)}
              />
            </div>
            <div className="dns-input-row">
              <span className="dns-label">Alternate</span>
              <input
                type="text"
                className="dns-input"
                placeholder="Optional"
                value={ipv6Alternate}
                onChange={(e) => onIpv6AlternateChange(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
