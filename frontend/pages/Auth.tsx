import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { useAuth } from '../App';
import { ChevronLeft } from 'lucide-react';
import { Seo } from '../components/Seo';

export const Auth: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, register } = useAuth();
  
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [retypePassword, setRetypePassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(searchParams.get('mode') === 'register' ? 'register' : 'login');
    setError(''); // Очищаем ошибки при смене режима
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        if (password !== retypePassword) {
          throw new Error("Passwords do not match");
        }
        await register(email, password);
      }
      navigate('/dashboard');
    } catch (err: any) {
        console.error(err);
        // Если ошибка от сервера (401, 400 и т.д.), выводим её текст
        if (err.response && err.response.data && err.response.data.detail) {
            setError(err.response.data.detail);
        } else {
            setError(err.message || 'Authentication failed');
        }
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = (newMode: 'login' | 'register') => {
    setMode(newMode);
    setError('');
    navigate(`/auth?mode=${newMode}`);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 relative">
      <Seo
        title="Account Access | Nullify"
        description="Sign in or register to save your protected Nullify image gallery."
        canonicalPath="/auth"
        robots="noindex,nofollow"
      />
      <div className="w-full max-w-md flex justify-start mb-8">
        <button 
            onClick={() => navigate('/')}
            className="w-12 h-12 rounded-full border border-gray-600 flex items-center justify-center text-teal-400 hover:bg-navy-800 hover:border-teal-400 transition-all"
            aria-label="Back to Home"
        >
            <ChevronLeft className="w-6 h-6" />
        </button>
      </div>

      <div className="w-full max-w-md">
        {/* Вкладки */}
        <div className="flex w-full mb-0 rounded-t-xl overflow-hidden border border-gray-700 border-b-0">
          <button
            onClick={() => toggleMode('register')}
            className={`flex-1 py-3 text-center font-bold text-sm transition-colors ${
              mode === 'register' 
                ? 'bg-teal-400 text-navy-900' 
                : 'bg-navy-900 text-gray-400 hover:text-white'
            }`}
          >
            Register
          </button>
          <button
            onClick={() => toggleMode('login')}
            className={`flex-1 py-3 text-center font-bold text-sm transition-colors ${
              mode === 'login' 
                ? 'bg-teal-400 text-navy-900' 
                : 'bg-navy-900 text-gray-400 hover:text-white'
            }`}
          >
            Log in
          </button>
        </div>

        {/* Форма */}
        <div className="bg-navy-900 border border-gray-700 rounded-b-xl p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-6">
            <Input
              type="text"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            
            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {mode === 'register' && (
              <Input
                type="password"
                placeholder="Retype password"
                value={retypePassword}
                onChange={(e) => setRetypePassword(e.target.value)}
                required
              />
            )}

            {error && (
              <div className="text-red-400 text-sm text-center bg-red-900/20 p-2 rounded border border-red-500/50">
                {error}
              </div>
            )}

            <div className="pt-4">
              <Button type="submit" fullWidth disabled={loading} variant="primary">
                 {loading 
                    ? 'Processing...' 
                    : (mode === 'login' ? 'Log in' : 'Register')
                 }
              </Button>
            </div>
            
            <div className="text-center">
              <a href="#" className="text-sm text-gray-400 hover:text-teal-400 transition-colors">
                Forgot the password?
              </a>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
