import { useState, useCallback, useRef } from 'react';
import type { NotificationData } from '../components';
import { CONSTANTS } from '../constants';

export function useNotifications() {
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const notificationTimeouts = useRef<Map<number, NodeJS.Timeout>>(new Map());

  const showNotification = useCallback((title: string, msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setNotifications((prev) => [...prev, { id, title, message: msg, type, removing: false }]);
    const duration = type === 'error' ? CONSTANTS.ERROR_NOTIFICATION_DURATION_MS : CONSTANTS.NOTIFICATION_DURATION_MS;
    
    const timeout = setTimeout(() => {
      setNotifications((prev) => 
        prev.map((n) => n.id === id ? { ...n, removing: true } : n)
      );
      setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        notificationTimeouts.current.delete(id);
      }, 300);
    }, duration);
    
    notificationTimeouts.current.set(id, timeout);
  }, []);

  const removeNotification = useCallback((id: number) => {
    const existingTimeout = notificationTimeouts.current.get(id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      notificationTimeouts.current.delete(id);
    }
    setNotifications((prev) => 
      prev.map((n) => n.id === id ? { ...n, removing: true } : n)
    );
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 300);
  }, []);

  return { notifications, showNotification, removeNotification };
}
