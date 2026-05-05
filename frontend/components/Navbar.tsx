import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../App';
import { Button } from './Button';
import { LogOut, Shield, User as UserIcon } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isDashboard = location.pathname === '/dashboard';
  const isAdmin = location.pathname === '/admin';

  return (
    <nav className="flex items-center justify-between px-6 py-4 bg-navy-900 border-b border-white/10">
      <Link to="/" className="text-2xl font-bold tracking-tighter text-teal-400 hover:opacity-80 transition-opacity">
        [null]ify
      </Link>

      <div className="flex items-center gap-6">
        {isLoggedIn && user ? (
          <>
            {!isDashboard ? (
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => navigate('/dashboard')}
                    className="flex items-center gap-3 text-gray-300 hover:text-white transition-colors group"
                  >
                    <div className="hidden md:flex flex-col items-end">
                      <span className="text-sm font-bold group-hover:text-teal-400 transition-colors">
                          {user.email}
                      </span>
                      <span className="text-xs text-gray-500">Go to Dashboard</span>
                    </div>
                    <div className="p-2 rounded-full bg-navy-800 border border-gray-700 group-hover:border-teal-400 transition-all">
                      <UserIcon className="w-5 h-5 text-teal-400" />
                    </div>
                  </button>

                  {user.role === 'admin' && !isAdmin && (
                    <button
                      onClick={() => navigate('/admin')}
                      className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors group"
                    >
                      <div className="hidden md:flex flex-col items-end">
                        <span className="text-sm font-bold group-hover:text-teal-400 transition-colors">
                          Admin
                        </span>
                        <span className="text-xs text-gray-500">Manage users</span>
                      </div>
                      <div className="p-2 rounded-full bg-navy-800 border border-gray-700 group-hover:border-teal-400 transition-all">
                        <Shield className="w-5 h-5 text-teal-400" />
                      </div>
                    </button>
                  )}
                </div>
            ) : (
                <div className="flex items-center gap-2 text-gray-400">
                    <UserIcon className="w-4 h-4" />
                    <span className="text-sm">{user.email}</span>
                </div>
            )}
            <div className="h-6 w-px bg-gray-700 mx-2"></div>
            <Button variant="secondary" onClick={logout} className="px-4 py-2 text-sm flex items-center gap-2">
              <span>Log out</span>
              <LogOut className="w-4 h-4 opacity-70" />
            </Button>
          </>
        ) : (
          <div className="flex items-center gap-4">
            <Link to="/auth?mode=login" className="text-white hover:text-teal-400 transition-colors font-medium text-sm">
              Log in
            </Link>
            <Button onClick={() => navigate('/auth?mode=register')} className="px-4 py-2 text-sm">
              Register
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
};
