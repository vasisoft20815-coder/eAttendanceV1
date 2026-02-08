import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Menu, X, LayoutDashboard, Users, UserCheck, 
  LogOut, ClipboardList, GraduationCap, Briefcase, BookOpen, UserCircle, Wifi, WifiOff 
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Role } from '../types';
import { api } from '../services/api';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSync, setPendingSync] = useState(0);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  useEffect(() => {
    const handleOnline = () => {
        setIsOnline(true);
        // Attempt sync when coming online
        api.syncPendingData().then(count => {
            if (count > 0) alert(`Synced ${count} offline attendance records.`);
            setPendingSync(0);
        });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Check for pending data on mount
    const pendingData = localStorage.getItem('eAttendance_offline_queue');
    if (pendingData) {
        setPendingSync(JSON.parse(pendingData).length);
        if (navigator.onLine) {
            handleOnline();
        }
    }

    return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const navItems = [
    { label: 'Dashboard', path: '/', icon: <LayoutDashboard size={20} /> },
    { label: 'Mark Attendance', path: '/attendance', icon: <UserCheck size={20} /> },
    { label: 'Students', path: '/students', icon: <GraduationCap size={20} /> },
    { label: 'Reports', path: '/reports', icon: <ClipboardList size={20} /> },
  ];

  // Only Admin can see Teachers and Classes
  if (user?.role === Role.ADMIN) {
    navItems.push(
      { label: 'Teachers', path: '/teachers', icon: <Briefcase size={20} /> },
      { label: 'Classes', path: '/classes', icon: <BookOpen size={20} /> }
    );
  }

  // Profile link (renamed for Teachers as requested)
  navItems.push({ 
      label: user?.role === Role.TEACHER ? 'Teacher Profile' : 'My Profile', 
      path: '/profile', 
      icon: <UserCircle size={20} /> 
  });

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center space-x-2 text-primary font-bold text-xl">
              <ClipboardList size={28} />
              <span>eAttendance</span>
            </div>
            <button onClick={toggleSidebar} className="lg:hidden text-gray-500">
              <X size={24} />
            </button>
          </div>

          <div className="flex flex-col flex-1 p-4 space-y-2 overflow-y-auto">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsSidebarOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive(item.path) 
                    ? 'bg-primary text-white shadow-md' 
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {item.icon}
                <span className="font-medium">{item.label}</span>
              </Link>
            ))}
          </div>

          <div className="p-4 border-t">
            {/* Network Status Indicator */}
            <div className="flex items-center justify-between mb-4 px-2 text-xs font-medium">
                <div className={`flex items-center gap-2 ${isOnline ? 'text-green-600' : 'text-gray-500'}`}>
                    {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
                    {isOnline ? 'Online' : 'Offline'}
                </div>
                {!isOnline && pendingSync > 0 && (
                    <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full">
                        {pendingSync} unsynced
                    </span>
                )}
            </div>

            <Link to="/profile" className="flex items-center space-x-3 mb-4 px-2 hover:bg-gray-50 p-2 rounded-lg transition-colors">
              <img 
                src={user?.avatar || "https://picsum.photos/40"} 
                alt="Profile" 
                className="w-10 h-10 rounded-full border border-gray-200"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                <p className="text-xs text-gray-500 truncate capitalize">{user?.role.toLowerCase()}</p>
              </div>
            </Link>
            <button 
              onClick={logout}
              className="flex items-center space-x-3 w-full px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut size={20} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden bg-white shadow-sm p-4 flex items-center justify-between z-10">
          <button onClick={toggleSidebar} className="text-gray-600">
            <Menu size={24} />
          </button>
          <span className="font-bold text-lg text-gray-800">
            {navItems.find(i => isActive(i.path))?.label || 'eAttendance'}
          </span>
          <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;