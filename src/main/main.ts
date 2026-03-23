import { app, BrowserWindow, ipcMain, Notification } from 'electron';
import * as path from 'path';
import { exec } from 'child_process';
import log from 'electron-log';
import {
  getNetworkInterfaces,
  setDns,
  clearDns,
  pingDnsServers,
} from './services/networkService';

log.initialize();
log.transports.file.level = 'info';

if (process.platform === 'win32') {
  app.setAppUserModelId('DNSChanger');
}

const DNS_QUERY_TIMEOUT = 5000;
const PING_TIMEOUT = 4000;

let mainWindow: BrowserWindow | null = null;

const APP_NAME = 'DNS Changer';
const REG_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';

async function setAutoLaunchReg(enable: boolean): Promise<{ success: boolean; error?: string }> {
  const exePath = app.getPath('exe');
  log.info(`Auto-launch: ${enable ? 'enabling' : 'disabling'}, path: ${exePath}`);

  return new Promise((resolve) => {
    if (enable) {
      const taskName = 'DNSChangerStartup';
      const cmd = `schtasks /create /tn "${taskName}" /tr "\\"${exePath}\\"" /sc onlogon /rl highest /f`;
      exec(cmd, (error, stdout, stderr) => {
        if (error) {
          log.error('Failed to create scheduled task:', error, stderr);
          resolve({ success: false, error: String(error) });
        } else {
          log.info('Auto-launch scheduled task created successfully');
          resolve({ success: true });
        }
      });
    } else {
      const taskName = 'DNSChangerStartup';
      const cmd = `schtasks /delete /tn "${taskName}" /f`;
      exec(cmd, (error) => {
        if (error) {
          log.error('Failed to delete scheduled task:', error);
          resolve({ success: false, error: String(error) });
        } else {
          log.info('Auto-launch scheduled task removed successfully');
          resolve({ success: true });
        }
      });
    }
  });
}

async function isAutoLaunchEnabled(): Promise<boolean> {
  return new Promise((resolve) => {
    const taskName = 'DNSChangerStartup';
    const cmd = `schtasks /query /tn "${taskName}"`;
    exec(cmd, (error) => {
      resolve(!error);
    });
  });
}

function createWindow() {
  const fs = require('fs');
  const rendererPath = path.join(__dirname, '../renderer/index.html');
  const isDev = !fs.existsSync(rendererPath);
  
  let iconPath: string;
  if (isDev || !process.resourcesPath) {
    iconPath = path.join(__dirname, '../../assets/icon.ico');
  } else {
    iconPath = path.join(process.resourcesPath, 'icon.ico');
  }
  if (!fs.existsSync(iconPath)) {
    iconPath = path.join(__dirname, '../../assets/icon.ico');
    if (!fs.existsSync(iconPath)) {
      iconPath = undefined as any;
    }
  }

  mainWindow = new BrowserWindow({
    width: 800,
    height: 700,
    minWidth: 700,
    minHeight: 600,
    frame: false,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    autoHideMenuBar: true,
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(rendererPath);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('get-network-interfaces', async () => {
  try {
    return await getNetworkInterfaces();
  } catch (error) {
    log.error('IPC get-network-interfaces error:', error);
    throw error;
  }
});

ipcMain.handle('set-dns', async (_, { interfaceAlias, server, ipv4Enabled, ipv6Enabled }) => {
  try {
    return await setDns(interfaceAlias, server, ipv4Enabled, ipv6Enabled);
  } catch (error) {
    log.error('IPC set-dns error:', error);
    throw error;
  }
});

ipcMain.handle('clear-dns', async (_, { interfaceAlias, ipv4Enabled, ipv6Enabled }) => {
  try {
    return await clearDns(interfaceAlias, ipv4Enabled, ipv6Enabled);
  } catch (error) {
    log.error('IPC clear-dns error:', error);
    throw error;
  }
});

ipcMain.handle('ping-servers', async (_, servers: string[]) => {
  try {
    return await pingDnsServers(servers);
  } catch (error) {
    log.error('IPC ping-servers error:', error);
    throw error;
  }
});

ipcMain.on('window-minimize', () => {
  mainWindow?.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.on('window-close', () => {
  mainWindow?.close();
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow?.isMaximized() ?? false;
});

ipcMain.handle('test-dns-server', async (_, ip: string) => {
  try {
    const { exec } = require('child_process');
    
    const pingResult = await new Promise<{ valid: boolean; ping?: number; error?: string }>((resolve) => {
      const start = Date.now();
      exec(`ping -n 1 -w ${PING_TIMEOUT} ${ip}`, { timeout: PING_TIMEOUT + 1000 }, (error: Error | null, stdout: string, stderr: string) => {
        const latency = Date.now() - start;
        if (error || stdout.includes('Request timed out') || stdout.includes('100% loss') || stdout.includes('unreachable')) {
          resolve({ valid: false, error: `DNS server ${ip} is not reachable` });
        } else {
          const match = stdout.match(/time[=<](\d+)ms/i);
          const ping = match ? parseInt(match[1]) : latency;
          resolve({ valid: true, ping });
        }
      });
    });

    if (!pingResult.valid) {
      return pingResult;
    }

    const dnsCheckResult = await new Promise<{ success: boolean }>((resolve) => {
      exec(`nslookup google.com ${ip}`, { timeout: DNS_QUERY_TIMEOUT }, (error: Error | null, stdout: string) => {
        resolve({ success: !error && !stdout.includes('NXDOMAIN') && !stdout.includes("can't find") && !stdout.includes('SERVFAIL') });
      });
    });

    if (!dnsCheckResult.success) {
      return { valid: false, error: `DNS server ${ip} does not respond to queries` };
    }

    return { valid: true, ping: pingResult.ping };
  } catch (error) {
    return { valid: false, error: 'Failed to test DNS server connectivity' };
  }
});

ipcMain.handle('show-notification', (_, { title, body }) => {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title,
      body,
      silent: false,
    });
    notification.show();
    return true;
  }
  return false;
});

ipcMain.handle('get-auto-launch', async () => {
  try {
    return await isAutoLaunchEnabled();
  } catch (error) {
    log.error('Error checking auto-launch status:', error);
    return false;
  }
});

ipcMain.handle('set-auto-launch', async (_, enabled: boolean) => {
  try {
    return await setAutoLaunchReg(enabled);
  } catch (error) {
    log.error('Error setting auto-launch:', error);
    return { success: false, error: String(error) };
  }
});

ipcMain.handle('get-app-info', async () => {
  const fs = require('fs');
  const packagePath = app.getAppPath() + '/package.json';
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    return {
      name: 'DNS Changer',
      version: packageJson.version || '1.0.0',
      author: packageJson.author || '',
    };
  } catch (error) {
    log.error('Error reading package.json:', error);
    return {
      name: 'DNS Changer',
      version: '1.0.0',
      author: '',
    };
  }
});
