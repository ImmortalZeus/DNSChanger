import { useState, useEffect, useCallback } from 'react';

export interface AppInfo {
  name: string;
  version: string;
  author: string;
}

export function useSettings() {
  const [autoLaunch, setAutoLaunch] = useState(true);
  const [appInfo, setAppInfo] = useState<AppInfo>({ name: '', version: '', author: '' });
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    try {
      const enabled = await window.electronAPI.getAutoLaunch();
      setAutoLaunch(enabled);
    } catch (err) {
      console.error('Failed to load auto-launch setting:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAppInfo = useCallback(async () => {
    try {
      const info = await window.electronAPI.getAppInfo();
      setAppInfo(info);
    } catch (err) {
      console.error('Failed to load app info:', err);
    }
  }, []);

  const toggleAutoLaunch = useCallback(async (enabled: boolean) => {
    setAutoLaunch(enabled);
    try {
      const result = await window.electronAPI.setAutoLaunch(enabled);
      if (!result.success) {
        setAutoLaunch(!enabled);
        console.error('Failed to set auto-launch:', result.error);
      }
    } catch (err) {
      setAutoLaunch(!enabled);
      console.error('Failed to set auto-launch:', err);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadAppInfo();
  }, [loadSettings, loadAppInfo]);

  return { autoLaunch, appInfo, loading, toggleAutoLaunch, loadSettings, loadAppInfo };
}
