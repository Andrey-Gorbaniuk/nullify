import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';

import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Admin } from './pages/Admin';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { Home } from './pages/Home';
import { fetchCurrentUser, logoutRequest, mockLogin, mockRegister } from './services/api';
import {
  clearAuthSession,
  getAccessToken,
  parseJwtUser,
  storeAuthSession,
} from './services/session';
import { User } from './types';

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const optimisticUser = parseJwtUser(token);
    if (optimisticUser) {
      setUser(optimisticUser);
    }

    fetchCurrentUser()
      .then(setUser)
      .catch(() => {
        if (!optimisticUser) {
          clearAuthSession();
          setUser(null);
        }
      });
  }, []);

  const login = async (email: string, password: string) => {
    const response = await mockLogin(email, password);
    storeAuthSession(response);
    setUser(response.user);
  };

  const register = async (email: string, password: string) => {
    const response = await mockRegister(email, password);
    storeAuthSession(response);
    setUser(response.user);
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } finally {
      clearAuthSession();
      setUser(null);
      window.location.href = '/';
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoggedIn: !!user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

const RoleRoute: React.FC<{
  user: User | null;
  allowedRoles: Array<'user' | 'admin'>;
  children: ReactNode;
}> = ({ user, allowedRoles, children }) => {
  if (!user) {
    return <Navigate to="/auth?mode=login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const App: React.FC = () => (
  <AuthProvider>
    <Router>
      <AuthenticatedApp />
    </Router>
  </AuthProvider>
);

const AuthenticatedApp: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="flex flex-col min-h-screen bg-navy-900 text-white font-sans selection:bg-teal-400 selection:text-navy-900">
      <Navbar />
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route
            path="/dashboard"
            element={(
              <RoleRoute user={user} allowedRoles={['user', 'admin']}>
                <Dashboard />
              </RoleRoute>
            )}
          />
          <Route
            path="/admin"
            element={(
              <RoleRoute user={user} allowedRoles={['admin']}>
                <Admin />
              </RoleRoute>
            )}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
};

export default App;
