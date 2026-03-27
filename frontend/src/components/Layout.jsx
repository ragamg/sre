import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Bug, 
  House, 
  Warning, 
  TreeStructure, 
  Scroll,
  SignOut,
  User,
  List,
  X
} from '@phosphor-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { capitalize } from '../lib/utils';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/', label: 'Dashboard', icon: House },
    { path: '/incidents', label: 'Incidents', icon: Warning },
    { path: '/topology', label: 'Topology', icon: TreeStructure },
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <div className="app-container" data-testid="app-layout">
      {/* Sidebar */}
      <aside className={`sidebar transition-transform duration-300 ${mobileMenuOpen ? 'translate-x-0' : ''}`} data-testid="sidebar">
        {/* Logo */}
        <div className="p-6 border-b border-slate-800">
          <Link to="/" className="flex items-center gap-3">
            <Bug size={32} weight="fill" className="text-rose-500" />
            <span className="text-xl font-black tracking-tight" style={{ fontFamily: 'Chivo' }}>
              Red Mantis
            </span>
          </Link>
          <p className="text-xs text-slate-500 mt-2">Reliability Control Plane</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4">
          {navItems.map(item => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`sidebar-nav-item ${isActive(item.path) ? 'sidebar-nav-item-active' : ''}`}
              data-testid={`nav-${item.label.toLowerCase()}`}
            >
              <item.icon size={20} weight={isActive(item.path) ? 'fill' : 'regular'} />
              {item.label}
            </Link>
          ))}
        </nav>

        {/* User Section */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-slate-700 flex items-center justify-center">
              <User size={16} className="text-slate-300" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <p className="text-xs text-slate-400 truncate">{capitalize(user?.role)}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            data-testid="logout-button"
          >
            <SignOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-content min-h-screen">
        {/* Mobile Header */}
        <header className="lg:hidden app-header flex items-center justify-between">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-600 hover:text-slate-900"
            data-testid="mobile-menu-toggle"
          >
            {mobileMenuOpen ? <X size={24} /> : <List size={24} />}
          </button>
          
          <Link to="/" className="flex items-center gap-2">
            <Bug size={24} weight="fill" className="text-rose-600" />
            <span className="font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>Red Mantis</span>
          </Link>
          
          <div className="w-10"></div>
        </header>

        {/* Page Content */}
        <main className="p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileMenuOpen(false)}
        ></div>
      )}
    </div>
  );
}
