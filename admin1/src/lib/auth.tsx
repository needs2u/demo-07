import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from './api';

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
}

const AuthContext = createContext<AuthContextType>({
  admin: null,
  loading: true,
  login: () => {},
  logout: () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('admin_token');
      if (token) {
        try {
          const adminData = await api.getAdminMe();
          setAdmin(adminData);
        } catch (err) {
          console.error("Failed to authenticate token", err);
          localStorage.removeItem('admin_token');
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const login = (token: string, adminData: AdminUser) => {
    localStorage.setItem('admin_token', token);
    setAdmin(adminData);
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    setAdmin(null);
  };

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
