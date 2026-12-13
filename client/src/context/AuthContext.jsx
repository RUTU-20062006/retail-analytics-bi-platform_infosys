import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

export const DEMO_CREDENTIALS = {
  admin: {
    email: 'admin@omnianalytics.com',
    password: 'admin123',
    name: 'Rutu',
    role: 'admin',
    initials: 'RK',
    title: 'Operations & BI Administrator',
    badge: 'Admin (Full Access)'
  },
  employee: {
    email: 'staff@omnianalytics.com',
    password: 'staff123',
    name: 'Priya Patel',
    role: 'employee',
    initials: 'PP',
    title: 'Retail Store Associate & Inventory Staff',
    badge: 'Employee (Stock Check)'
  }
};

export function AuthProvider({ children }) {
  // Always start unauthenticated so the login screen appears first
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [targetRole, setTargetRole] = useState('admin');

  // Login via Backend JWT/bcrypt endpoint with seamless offline fallback
  const login = async (role, email, password) => {
    if (!email || !password) {
      return { success: false, error: 'Please enter both email and password.' };
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, email: cleanEmail, password: cleanPass })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.token && data.user) {
        sessionStorage.setItem('omni_token', data.token);
        setToken(data.token);
        setUser(data.user);
        setIsAuthenticated(true);
        return { success: true };
      }

      if (res.status === 401 || res.status === 403 || res.status === 429) {
        return {
          success: false,
          error: data.error || 'Invalid credentials. Please verify your email and password.'
        };
      }
    } catch {
      // Backend offline -> fallback to local credential check
    }

    if (role === 'admin') {
      if (cleanEmail !== DEMO_CREDENTIALS.admin.email.toLowerCase() || cleanPass !== DEMO_CREDENTIALS.admin.password) {
        return {
          success: false,
          error: 'Invalid Administrator credentials. Please verify your email and password.'
        };
      }
      setUser(DEMO_CREDENTIALS.admin);
      setIsAuthenticated(true);
      return { success: true };
    }

    if (role === 'employee') {
      if (cleanEmail !== DEMO_CREDENTIALS.employee.email.toLowerCase() || cleanPass !== DEMO_CREDENTIALS.employee.password) {
        return {
          success: false,
          error: 'Invalid Store Associate credentials. Please verify your email and password.'
        };
      }
      setUser(DEMO_CREDENTIALS.employee);
      setIsAuthenticated(true);
      return { success: true };
    }

    return { success: false, error: 'Unknown role selected.' };
  };

  // Logout returns to login screen and clears JWT token
  const logout = () => {
    sessionStorage.removeItem('omni_token');
    setToken(null);
    setIsAuthenticated(false);
    setUser(null);
  };

  // Switch role prompts for credentials on login screen
  const switchRole = (newRole) => {
    const nextRole = newRole || (user?.role === 'admin' ? 'employee' : 'admin');
    sessionStorage.removeItem('omni_token');
    setToken(null);
    setTargetRole(nextRole);
    setIsAuthenticated(false);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        targetRole,
        setTargetRole,
        isAdmin: user?.role === 'admin',
        isEmployee: user?.role === 'employee',
        login,
        logout,
        switchRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
