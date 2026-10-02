import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from './api';
import { toPagePermissions } from './adminPages';

interface AdminUser {
  id: string;
  username: string;
  roleId: string;
  categoryId?: string | null;
  role?: any;
  category?: any;
}

interface AuthContextType {
  admin: AdminUser | null;
  loading: boolean;
  login: (token: string, admin: AdminUser) => void;
  logout: () => void;
  // An admin with no roleId assigned at all (the "super-admin, no role"
  // convention — see backend's adminLogin comment) has no role.permissions
  // array either, and is treated as unrestricted, same as the backend's own
  // requirePermission legacy-token fallback. Only an admin who HAS a role,
  // whose permissions array doesn't include this key, is denied.
  hasPermission: (permission: string) => boolean;
  // Exposed so a page that just changed the CURRENT admin's own role (e.g.
  // toggling a permission for your own role in Roles & Access) can pull the
  // update into this session immediately, instead of waiting for the
  // interval/focus refresh below to eventually catch it.
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  admin: null,
  loading: true,
  login: () => {},
  logout: () => {},
  hasPermission: () => true,
  refreshAdmin: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(() => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('admin_user') : null;
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
    const saved = typeof window !== 'undefined' ? localStorage.getItem('admin_user') : null;
    return Boolean(token && !saved);
  });

  const refreshAdmin = async () => {
    const token = localStorage.getItem('admin_token');
    if (!token) return;
    try {
      const adminData = await api.getAdminMe();
      setAdmin(adminData);
      localStorage.setItem('admin_user', JSON.stringify(adminData));
    } catch (err: any) {
      console.error("Failed to authenticate token", err);
      // ONLY log out if the backend explicitly rejected the token as invalid or expired (401 / 403).
      // Transient network drops, timeouts, and server 5xx errors must NEVER destroy the user's session.
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        setAdmin(null);
      }
    }
  };

  useEffect(() => {
    // Was a one-shot fetch on mount only — an admin's role/permissions
    // (edited elsewhere in Roles & Access, by a different admin, in the
    // same or another tab) never updated in an already-open session no
    // matter how long they waited; only a hard page reload re-ran this
    // effect and picked up the change. Refetching on an interval and on
    // window focus makes an already-open admin1 tab notice a role change
    // within a minute (or immediately on tabbing back in) without needing
    // a manual refresh — same fix this same complaint needs everywhere
    // else in this app that only ever fetched once on mount.
    refreshAdmin().finally(() => setLoading(false));

    const intervalId = setInterval(refreshAdmin, 60_000);
    window.addEventListener('focus', refreshAdmin);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', refreshAdmin);
    };
  }, []);

  const login = (token: string, adminData: AdminUser) => {
    localStorage.setItem('admin_token', token);
    localStorage.setItem('admin_user', JSON.stringify(adminData));
    setAdmin(adminData);
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    setAdmin(null);
  };

  // Page-based: `permission` is a page key (e.g. "page.partners"); an old
  // key passed here is mapped to its page(s). A role only has the pages
  // ticked for it in Roles & Access; an admin with no role is super-admin.
  const hasPermission = (permission: string): boolean => {
    if (!admin) return false;
    if (!admin.roleId) return true;
    const pages = toPagePermissions(Array.isArray(admin.role?.permissions) ? admin.role.permissions : []);
    const wanted = toPagePermissions([permission]);
    return wanted.some((p) => pages.includes(p));
  };

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout, hasPermission, refreshAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
