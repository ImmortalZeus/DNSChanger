import { useState, useEffect, useCallback } from 'react';
import { serversList, DNSServer } from './data/servers';
import type { NetworkInterface } from './types';
import { CONSTANTS } from './constants';
import { useNotifications } from './hooks';
import {
  TitleBar,
  Notifications,
  NetworkInterfaceCard,
  ServerList,
  CustomServerForm,
  ActionButtons,
  Settings,
} from './components';
import './styles/index.css';

interface ServerWithPing extends DNSServer {
  ping: number | null;
}

type View = 'main' | 'settings';

function App() {
  const [currentView, setCurrentView] = useState<View>('main');
  const [interfaces, setInterfaces] = useState<NetworkInterface[]>([]);
  const [selectedInterface, setSelectedInterface] = useState<string>('all');
  const [servers, setServers] = useState<ServerWithPing[]>(
    serversList.map((s) => ({ ...s, ping: null }))
  );
  const [selectedServer, setSelectedServer] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [loadingAction, setLoadingAction] = useState<'apply' | 'clear' | null>(null);
  const [loadingInterfaces, setLoadingInterfaces] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'preset' | 'custom'>('preset');
  const [customIpv4Enabled, setCustomIpv4Enabled] = useState(true);
  const [customIpv6Enabled, setCustomIpv6Enabled] = useState(false);
  const [customIpv4Primary, setCustomIpv4Primary] = useState('');
  const [customIpv4Alternate, setCustomIpv4Alternate] = useState('');
  const [customIpv6Primary, setCustomIpv6Primary] = useState('');
  const [customIpv6Alternate, setCustomIpv6Alternate] = useState('');
  const [shake, setShake] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const { notifications, showNotification, removeNotification } = useNotifications();

  const loadInterfaces = useCallback(async () => {
    setLoadingInterfaces(true);
    try {
      const result = await window.electronAPI.getNetworkInterfaces();
      const connectedInterfaces = result.filter((i) => i.status === 'Connected');
      setInterfaces(connectedInterfaces);
      if (connectedInterfaces.length > 0 && selectedInterface !== 'all' && !connectedInterfaces.find(i => i.alias === selectedInterface)) {
        setSelectedInterface(connectedInterfaces[0].alias);
      }
    } catch (err) {
      console.error('Failed to load interfaces:', err);
      showNotification('Error', 'Failed to load network interfaces', 'error');
    } finally {
      setLoadingInterfaces(false);
    }
  }, [selectedInterface, showNotification]);

  const pingServers = useCallback(async () => {
    try {
      const allServers = serversList.flatMap((s) => s.ipv4servers);
      const uniqueServers = [...new Set(allServers)];
      const results = await window.electronAPI.pingServers(uniqueServers);

      const serverPingMap = new Map<string, number | null>();
      results.forEach((time, server) => {
        serverPingMap.set(server, time);
      });

      setServers((prev) =>
        prev.map((s) => ({
          ...s,
          ping: s.ipv4servers[0] ? serverPingMap.get(s.ipv4servers[0]) ?? null : null,
        }))
      );
    } catch (err) {
      console.error('Failed to ping servers:', err);
    }
  }, []);

  useEffect(() => {
    loadInterfaces();
    pingServers();
    const interval = setInterval(pingServers, CONSTANTS.DNS_PING_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadInterfaces, pingServers]);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), CONSTANTS.SHAKE_DURATION_MS);
  };

  const handleSetDns = async () => {
    if (activeTab === 'preset') {
      if (!selectedServer) {
        showNotification('Error', 'Please select a DNS server', 'error');
        return;
      }

      const server = serversList.find((s) => s.key === selectedServer);
      if (!server) return;

      setLoading(true);
      setLoadingMessage('Applying DNS...');
      setLoadingAction('apply');

      try {
        if (selectedInterface === 'all') {
          for (const iface of interfaces) {
            const result = await window.electronAPI.setDns(
              iface.alias,
              server,
              iface.ipv4Enabled,
              iface.ipv6Enabled
            );
            if (!result.success) {
              showNotification('DNS Change Failed', `${server.name} could not be set on ${iface.alias}`, 'error');
              setLoading(false);
              setLoadingAction(null);
              return;
            }
          }
          showNotification('DNS Changed', `${server.name} (${server.ipv4servers[0]}) set on all interfaces`, 'success');
          await loadInterfaces();
        } else {
          const iface = interfaces.find((i) => i.alias === selectedInterface);
          if (!iface) {
            showNotification('Error', 'Selected interface not found', 'error');
            setLoading(false);
            setLoadingAction(null);
            return;
          }
          const result = await window.electronAPI.setDns(
            iface.alias,
            server,
            iface.ipv4Enabled,
            iface.ipv6Enabled
          );
          if (result.success) {
            showNotification('DNS Changed', `${server.name} (${server.ipv4servers[0]}) set on ${iface.alias}`, 'success');
            await loadInterfaces();
          } else {
            showNotification('DNS Change Failed', result.message, 'error');
          }
        }
      } catch (err) {
        showNotification('Error', 'Failed to set DNS', 'error');
        console.error(err);
      } finally {
        setLoading(false);
        setLoadingAction(null);
      }
    } else {
      const errors: string[] = [];
      
      if (customIpv4Enabled && !customIpv4Primary.trim()) {
        errors.push('IPv4 Preferred DNS is required when IPv4 is enabled');
      }
      if (customIpv6Enabled && !customIpv6Primary.trim()) {
        errors.push('IPv6 Preferred DNS is required when IPv6 is enabled');
      }
      if (!customIpv4Enabled && !customIpv6Enabled) {
        errors.push('At least one protocol (IPv4 or IPv6) must be enabled');
      }

      if (customIpv4Enabled && customIpv4Primary.trim()) {
        const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
        if (!ipv4Regex.test(customIpv4Primary.trim())) {
          errors.push('Invalid IPv4 Preferred address format');
        }
        if (customIpv4Primary.trim().startsWith('192.168.') || customIpv4Primary.trim().startsWith('10.') || customIpv4Primary.trim().startsWith('172.')) {
          errors.push('Private IP addresses cannot be used as public DNS');
        }
      }

      if (customIpv4Alternate.trim()) {
        const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
        if (!ipv4Regex.test(customIpv4Alternate.trim())) {
          errors.push('Invalid IPv4 Alternate address format');
        }
        if (customIpv4Alternate.trim().startsWith('192.168.') || customIpv4Alternate.trim().startsWith('10.') || customIpv4Alternate.trim().startsWith('172.')) {
          errors.push('Private IP addresses cannot be used as public DNS');
        }
      }

      if (errors.length > 0) {
        triggerShake();
        showNotification('Validation Error', errors[0], 'error');
        return;
      }

      const ipv4Servers: string[] = [];
      if (customIpv4Enabled && customIpv4Primary.trim()) {
        ipv4Servers.push(customIpv4Primary.trim());
        if (customIpv4Alternate.trim()) {
          ipv4Servers.push(customIpv4Alternate.trim());
        }
      }

      const ipv6Servers: string[] = [];
      if (customIpv6Enabled && customIpv6Primary.trim()) {
        ipv6Servers.push(customIpv6Primary.trim());
        if (customIpv6Alternate.trim()) {
          ipv6Servers.push(customIpv6Alternate.trim());
        }
      }

      const customServer = {
        key: 'custom',
        ipv4servers: ipv4Servers,
        ipv6servers: ipv6Servers,
      };

      const ipv4Enabled = !!(customIpv4Enabled && customIpv4Primary.trim());
      const ipv6Enabled = !!(customIpv6Enabled && customIpv6Primary.trim());

      setLoading(true);
      setLoadingMessage('Applying DNS...');
      setLoadingAction('apply');
      showNotification('Checking DNS', 'Verifying custom DNS server reachability...', 'info');

      try {
        if (ipv4Enabled) {
          const testResult = await window.electronAPI.testDnsServer(customIpv4Primary.trim());
          if (!testResult.valid) {
            showNotification('DNS Unreachable', testResult.error || 'DNS server is not reachable', 'error');
            setLoading(false);
            setLoadingAction(null);
            return;
          }
          showNotification('DNS Verified', `${customIpv4Primary} is reachable (${testResult.ping}ms)`, 'success');
        }

        if (ipv6Enabled && customIpv6Primary.trim()) {
          const testResult = await window.electronAPI.testDnsServer(customIpv6Primary.trim());
          if (!testResult.valid) {
            showNotification('DNS Unreachable', testResult.error || 'DNS server is not reachable', 'error');
            setLoading(false);
            setLoadingAction(null);
            return;
          }
          showNotification('DNS Verified', `${customIpv6Primary} is reachable (${testResult.ping}ms)`, 'success');
        }
        if (selectedInterface === 'all') {
          for (const iface of interfaces) {
            const result = await window.electronAPI.setDns(
              iface.alias,
              customServer,
              ipv4Enabled,
              ipv6Enabled
            );
            if (!result.success) {
              showNotification('DNS Change Failed', `Could not set custom DNS on ${iface.alias}`, 'error');
              setLoading(false);
              setLoadingAction(null);
              return;
            }
          }
          const dnsStr = ipv4Enabled && ipv6Enabled 
            ? `IPv4: ${customIpv4Primary}${customIpv4Alternate ? ', ' + customIpv4Alternate : ''}, IPv6: ${customIpv6Primary}${customIpv6Alternate ? ', ' + customIpv6Alternate : ''}`
            : ipv4Enabled 
              ? `${customIpv4Primary}${customIpv4Alternate ? ', ' + customIpv4Alternate : ''}`
              : `${customIpv6Primary}${customIpv6Alternate ? ', ' + customIpv6Alternate : ''}`;
          showNotification('DNS Changed', `Custom DNS (${dnsStr}) set on all interfaces`, 'success');
          await loadInterfaces();
        } else {
          const iface = interfaces.find((i) => i.alias === selectedInterface);
          if (!iface) {
            showNotification('Error', 'Selected interface not found', 'error');
            setLoading(false);
            setLoadingAction(null);
            return;
          }
          const result = await window.electronAPI.setDns(
            iface.alias,
            customServer,
            ipv4Enabled,
            ipv6Enabled
          );
          if (result.success) {
            const dnsStr = ipv4Enabled && ipv6Enabled 
              ? `IPv4: ${customIpv4Primary}${customIpv4Alternate ? ', ' + customIpv4Alternate : ''}, IPv6: ${customIpv6Primary}${customIpv6Alternate ? ', ' + customIpv6Alternate : ''}`
              : ipv4Enabled 
                ? `${customIpv4Primary}${customIpv4Alternate ? ', ' + customIpv4Alternate : ''}`
                : `${customIpv6Primary}${customIpv6Alternate ? ', ' + customIpv6Alternate : ''}`;
            showNotification('DNS Changed', `Custom DNS (${dnsStr}) set on ${iface.alias}`, 'success');
            await loadInterfaces();
          } else {
            showNotification('DNS Change Failed', result.message, 'error');
          }
        }
      } catch (err) {
        showNotification('Error', 'Failed to set DNS', 'error');
        console.error(err);
      } finally {
        setLoading(false);
        setLoadingAction(null);
      }
    }
  };

  const handleClearDns = async () => {
    setLoading(true);
    setLoadingMessage('Clearing DNS...');
    setLoadingAction('clear');

    try {
      if (selectedInterface === 'all') {
        for (const iface of interfaces) {
          const result = await window.electronAPI.clearDns(
            iface.alias,
            iface.ipv4Enabled,
            iface.ipv6Enabled
          );
          if (!result.success) {
            showNotification('DNS Clear Failed', `Could not clear DNS on ${iface.alias}`, 'error');
            setLoading(false);
            setLoadingAction(null);
            return;
          }
        }
        showNotification('DNS Cleared', 'DNS reset to DHCP (automatic) on all interfaces', 'success');
        await loadInterfaces();
      } else {
        const iface = interfaces.find((i) => i.alias === selectedInterface);
        if (!iface) {
          showNotification('Error', 'Selected interface not found', 'error');
          setLoading(false);
          setLoadingAction(null);
          return;
        }

        const result = await window.electronAPI.clearDns(
          iface.alias,
          iface.ipv4Enabled,
          iface.ipv6Enabled
        );
        if (result.success) {
          showNotification('DNS Cleared', `DNS reset to DHCP (automatic) on ${iface.alias}`, 'success');
          await loadInterfaces();
        } else {
          showNotification('DNS Clear Failed', result.message, 'error');
        }
      }
    } catch (err) {
      showNotification('Error', 'Failed to clear DNS', 'error');
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingAction(null);
    }
  };

  const handleMinimize = () => window.electronAPI.minimize();
  const handleMaximize = () => window.electronAPI.maximize();
  const handleClose = () => window.electronAPI.close();

  const handleViewChange = (view: View) => {
    if (view === currentView) return;
    setCurrentView(view);
    setViewKey((prev) => prev + 1);
  };

  const renderMainView = () => (
    <div className="view-container">
      <NetworkInterfaceCard
        interfaces={interfaces}
        selectedInterface={selectedInterface}
        onInterfaceChange={setSelectedInterface}
        disabled={loading}
      />

      <div className="card servers-card">
        <div className="card-header">
          <div className="card-header-left">
            <h2>DNS Servers</h2>
            <div className="tabs">
              <button 
                className={`tab ${activeTab === 'preset' ? 'active' : ''}`}
                onClick={() => setActiveTab('preset')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6h16M4 12h16M4 18h7"/>
                </svg>
                List
              </button>
              <button 
                className={`tab ${activeTab === 'custom' ? 'active' : ''}`}
                onClick={() => setActiveTab('custom')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14"/>
                </svg>
                Custom
              </button>
            </div>
          </div>
          {activeTab === 'preset' && (
            <input
              type="text"
              className="search-input"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          )}
        </div>

        {activeTab === 'preset' ? (
          <ServerList
            servers={servers.filter((server) => {
              if (!searchQuery) return true;
              const query = searchQuery.toLowerCase();
              return (
                server.name.toLowerCase().includes(query) ||
                server.ipv4servers.some((s) => s.includes(query)) ||
                server.ipv6servers.some((s) => s.includes(query)) ||
                server.tags.some((t) => t.toLowerCase().includes(query))
              );
            })}
            selectedServer={selectedServer}
            onSelectServer={setSelectedServer}
          />
        ) : (
          <CustomServerForm
            ipv4Enabled={customIpv4Enabled}
            ipv6Enabled={customIpv6Enabled}
            ipv4Primary={customIpv4Primary}
            ipv4Alternate={customIpv4Alternate}
            ipv6Primary={customIpv6Primary}
            ipv6Alternate={customIpv6Alternate}
            onIpv4EnabledChange={setCustomIpv4Enabled}
            onIpv6EnabledChange={setCustomIpv6Enabled}
            onIpv4PrimaryChange={setCustomIpv4Primary}
            onIpv4AlternateChange={setCustomIpv4Alternate}
            onIpv6PrimaryChange={setCustomIpv6Primary}
            onIpv6AlternateChange={setCustomIpv6Alternate}
          />
        )}
      </div>

      <ActionButtons
        onApply={handleSetDns}
        onClear={handleClearDns}
        onRefresh={() => { loadInterfaces(); pingServers(); }}
        loading={loading}
        loadingAction={loadingAction}
        applyDisabled={activeTab === 'preset' && !selectedServer}
        shake={shake}
      />
    </div>
  );

  const renderSettingsView = () => (
    <div className="view-container">
      <Settings />
    </div>
  );

  return (
    <div className="app">
      <TitleBar
        onMinimize={handleMinimize}
        onMaximize={handleMaximize}
        onClose={handleClose}
      />

      <div className="app-body">
        <nav className="sidebar">
          <div className="sidebar-top">
            <button 
              className={`sidebar-item ${currentView === 'main' ? 'active' : ''}`}
              onClick={() => handleViewChange('main')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/>
                <path d="M12 6v6l4 2"/>
              </svg>
              <span className="sidebar-tooltip">DNS Changer</span>
            </button>
          </div>
          <div className="sidebar-bottom">
            <button 
              className={`sidebar-item ${currentView === 'settings' ? 'active' : ''}`}
              onClick={() => handleViewChange('settings')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
              <span className="sidebar-tooltip">Settings</span>
            </button>
          </div>
        </nav>

        <div className="main-content">
          <Notifications notifications={notifications} onRemove={removeNotification} />
          
          <div key={viewKey} className="view-container">
            {currentView === 'main' ? renderMainView() : renderSettingsView()}
          </div>
        </div>
      </div>

      {(loadingInterfaces || loading) && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <p>{loadingInterfaces ? 'Loading network interfaces...' : loadingMessage}</p>
        </div>
      )}
    </div>
  );
}

export default App;
