import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Bug, Eye, EyeSlash, Spinner } from '@phosphor-icons/react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    const result = await login(email, password);
    
    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex" data-testid="login-page">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-slate-900 text-white p-12 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-12">
            <Bug size={40} weight="fill" className="text-rose-500" />
            <span className="text-2xl font-black tracking-tight" style={{ fontFamily: 'Chivo' }}>
              Red Mantis
            </span>
          </div>
          
          <h1 className="text-4xl font-black tracking-tight mb-6" style={{ fontFamily: 'Chivo' }}>
            Banking-Grade<br />SRE AI Platform
          </h1>
          
          <p className="text-slate-400 text-lg leading-relaxed max-w-md">
            Governed operational resilience with AI-assisted incident detection, 
            correlation, root cause analysis, and policy-aware remediation workflows.
          </p>
        </div>
        
        <div className="text-slate-500 text-sm">
          <p>Reliability Control Plane v1.0</p>
          <p className="mt-1">Venakan Info Solutions LLC</p>
        </div>
      </div>
      
      {/* Right Panel - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <Bug size={36} weight="fill" className="text-rose-600" />
            <span className="text-xl font-black tracking-tight" style={{ fontFamily: 'Chivo' }}>
              Red Mantis
            </span>
          </div>
          
          <div className="bg-white border border-slate-200 p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-2" style={{ fontFamily: 'Chivo' }}>
              Sign In
            </h2>
            <p className="text-slate-500 text-sm mb-6">
              Access the Reliability Control Plane
            </p>
            
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-sm mb-6" data-testid="login-error">
                {error}
              </div>
            )}
            
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="sre@company.com"
                  required
                  data-testid="login-email-input"
                />
              </div>
              
              <div className="mb-6">
                <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pr-10"
                    placeholder="••••••••"
                    required
                    data-testid="login-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    data-testid="toggle-password-visibility"
                  >
                    {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              
              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full flex items-center justify-center gap-2"
                data-testid="login-submit-button"
              >
                {isLoading ? (
                  <>
                    <Spinner size={18} className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>
            
            <p className="text-center text-sm text-slate-500 mt-6">
              Don't have an account?{' '}
              <Link to="/register" className="text-rose-600 hover:text-rose-700 font-medium" data-testid="register-link">
                Register
              </Link>
            </p>
          </div>
          
          {/* Demo Credentials */}
          <div className="mt-6 bg-slate-100 border border-slate-200 p-4 text-sm">
            <p className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
              Demo Credentials
            </p>
            <p className="text-slate-600 font-mono text-xs">
              SRE: sre@redmantis.io / demo123<br />
              Commander: commander@redmantis.io / demo123
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
