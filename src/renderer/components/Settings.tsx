import React from 'react';
import { useSettings } from '../hooks';
import '../types';

export const Settings: React.FC = () => {
  const { autoLaunch, appInfo, loading, toggleAutoLaunch } = useSettings();

  return (
    <div className="settings-panel">
      <div className="card">
        <div className="settings-section">
          <h3>General</h3>
          
          <div className="settings-item">
            <div className="settings-item-info">
              <span className="settings-item-label">Start with Windows</span>
              <span className="settings-item-description">Automatically start DNS Changer when you log in</span>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={autoLaunch}
                onChange={(e) => toggleAutoLaunch(e.target.checked)}
                disabled={loading}
              />
              <span className="toggle-slider"></span>
            </label>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="settings-section">
          <h3>About</h3>
          <div className="about-card">
            <p>{appInfo.name || 'DNS Changer'}</p>
            <p>Version {appInfo.version || '1.0.0'}</p>
            {appInfo.author && <p>by {appInfo.author}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
