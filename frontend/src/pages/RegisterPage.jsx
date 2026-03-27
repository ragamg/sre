import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Bug, Eye, EyeSlash, Spinner } from '@phosphor-icons/react';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'platform_engineer',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    const result = await register(formData);
    
    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
    
    setIsLoading(false);
  };

  const roles = [
    { value: 'platform_engineer', label: 'Platform Engineer / SRE' },
    { value: 'incident_commander', label: 'Incident Commander' },
    { value: 'risk_reviewer', label: 'Risk / Compliance Reviewer' },
    { value: 'executive', label: 'Executive (Read-Only)' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8" data-testid="register-page">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <Bug size={36} weight="fill" className="text-rose-600" />
          <span className="text-xl font-black tracking-tight" style={{ fontFamily: 'Chivo' }}>
            Red Mantis
          </span>
        </div>
        
        <div className="bg-white border border-slate-200 p-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-2" style={{ fontFamily: 'Chivo' }}>
            Create Account
          </h2>
          <p className="text-slate-500 text-sm mb-6">
            Join the Reliability Control Plane
          </p>
          
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-sm mb-6" data-testid="register-error">
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                Full Name
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input-field"
                placeholder="Jane Smith"
                required
                data-testid="register-name-input"
              />
            </div>
            
            <div className="mb-4">
              <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                Email
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="input-field"
                placeholder="jane@company.com"
                required
                data-testid="register-email-input"
              />
            </div>
            
            <div className="mb-4">
              <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pr-10"
                  placeholder="••••••••"
                  required
                  minLength={6}
                  data-testid="register-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            
            <div className="mb-6">
              <label className="block text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-2">
                Role
              </label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="input-field"
                data-testid="register-role-select"
              >
                {roles.map(role => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>
            
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full flex items-center justify-center gap-2"
              data-testid="register-submit-button"
            >
              {isLoading ? (
                <>
                  <Spinner size={18} className="animate-spin" />
                  Creating account...
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>
          
          <p className="text-center text-sm text-slate-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-rose-600 hover:text-rose-700 font-medium" data-testid="login-link">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
