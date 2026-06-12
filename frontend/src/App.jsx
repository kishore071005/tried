import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import CitizenPortal from './pages/CitizenPortal';
import ReportsPage from './pages/ReportsPage';
import AlertsPage from './pages/AlertsPage';
import SettingsPage from './pages/SettingsPage';

const API_BASE_URL = 'http://localhost:5000';

export default function App() {
  const [user, setUser] = useState(null);
  const [currentPage, setCurrentPage] = useState('landing');
  const [trackAppId, setTrackAppId] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [showNotificationDrawer, setShowNotificationDrawer] = useState(false);

  // Restore session from localStorage if present
  useEffect(() => {
    const cachedUser = localStorage.getItem('smartcert_user');
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser));
        setCurrentPage('dashboard');
      } catch (e) {
        localStorage.removeItem('smartcert_user');
      }
    }
  }, []);

  // Poll alerts if an officer or admin is logged in
  const fetchAlerts = () => {
    if (!user || user.role === 'citizen') return;
    
    let url = `${API_BASE_URL}/api/alerts`;
    if (user.role === 'mandal') {
      url += `?mandal=${encodeURIComponent(user.mandal)}`;
    }

    fetch(url)
      .then(res => res.json())
      .then(data => {
        setAlerts(data);
      })
      .catch(err => console.error("Error polling alerts:", err));
  };

  useEffect(() => {
    fetchAlerts();
    // Refresh alerts every 10 seconds
    const interval = setInterval(fetchAlerts, 10000);
    return () => clearInterval(interval);
  }, [user]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    localStorage.setItem('smartcert_user', JSON.stringify(userData));
    setCurrentPage('dashboard');
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('smartcert_user');
    setCurrentPage('landing');
    setShowNotificationDrawer(false);
  };

  const toggleNotificationDrawer = () => {
    setShowNotificationDrawer(!showNotificationDrawer);
    fetchAlerts(); // Fresh load
  };

  // Select page template to render
  const renderPage = () => {
    switch (currentPage) {
      case 'landing':
        return <LandingPage setCurrentPage={setCurrentPage} setTrackAppId={setTrackAppId} apiBaseUrl={API_BASE_URL} />;
      case 'login':
        return <LoginPage onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
      case 'dashboard':
        return user ? <Dashboard user={user} setCurrentPage={setCurrentPage} apiBaseUrl={API_BASE_URL} /> : <LoginPage onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
      case 'citizen-portal':
        return <CitizenPortal user={user} trackAppId={trackAppId} setTrackAppId={setTrackAppId} apiBaseUrl={API_BASE_URL} />;
      case 'reports':
        return user ? <ReportsPage user={user} apiBaseUrl={API_BASE_URL} /> : <LoginPage onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
      case 'alerts':
        return user ? <AlertsPage user={user} setCurrentPage={setCurrentPage} setTrackAppId={setTrackAppId} apiBaseUrl={API_BASE_URL} /> : <LoginPage onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
      case 'settings':
        return user ? <SettingsPage user={user} apiBaseUrl={API_BASE_URL} /> : <LoginPage onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
      default:
        return <LandingPage setCurrentPage={setCurrentPage} setTrackAppId={setTrackAppId} apiBaseUrl={API_BASE_URL} />;
    }
  };

  // Full screen layout for login page
  const isLoginPage = currentPage === 'login';

  return (
    <div className="app-container">
      {/* Sidebar - hidden on login page */}
      {!isLoginPage && (
        <Sidebar
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          user={user}
          onLogout={handleLogout}
        />
      )}

      {/* Main Right Content Panel */}
      <div 
        className="main-content" 
        style={{ 
          marginLeft: isLoginPage ? 0 : '260px',
          width: isLoginPage ? '100%' : 'calc(100% - 260px)'
        }}
      >
        {/* Top Header Navbar - hidden on login page */}
        {!isLoginPage && (
          <Navbar
            user={user}
            notificationsCount={alerts.filter(a => a.slaStatus === 'Breached').length}
            onNotificationClick={toggleNotificationDrawer}
          />
        )}

        {/* Page Body */}
        {renderPage()}
      </div>

      {/* Notification Drawer Panel */}
      {showNotificationDrawer && user && user.role !== 'citizen' && (
        <div style={{
          position: 'fixed',
          top: '70px',
          right: 0,
          width: '380px',
          height: 'calc(100vh - 70px)',
          backgroundColor: '#ffffff',
          boxShadow: '-4px 0 15px rgba(0,0,0,0.1)',
          borderLeft: '1px solid #e2e8f0',
          zIndex: 85,
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideIn 0.2s ease-out'
        }}>
          <style>{`
            @keyframes slideIn {
              from { transform: translateX(100%); }
              to { transform: translateX(0); }
            }
          `}</style>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.05rem', color: '#073447', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🚨 Active SLA Breaches ({alerts.filter(a => a.slaStatus === 'Breached').length})
            </h3>
            <button 
              onClick={() => setShowNotificationDrawer(false)}
              style={{ border: 'none', background: 'none', fontSize: '1.25rem', cursor: 'pointer', color: '#64748b' }}
            >
              ✕
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {alerts.filter(a => a.slaStatus === 'Breached').length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#64748b', fontSize: '0.875rem' }}>
                ✓ No active critical SLA breaches reported.
              </div>
            ) : (
              alerts.filter(a => a.slaStatus === 'Breached').map(app => (
                <div 
                  key={app.id}
                  style={{
                    border: '1px solid #fee2e2',
                    borderRadius: '8px',
                    padding: '12px',
                    backgroundColor: '#fef2f2',
                    fontSize: '0.8rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#991b1b', marginBottom: '4px' }}>
                    <span>{app.id}</span>
                    <span>{app.daysPassed} Days Old</span>
                  </div>
                  <div style={{ color: '#1e293b', marginBottom: '6px' }}>
                    <b>{app.citizenName}</b> - {app.certificateType}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#475569' }}>Village: {app.village}</span>
                    <button
                      onClick={() => {
                        setShowNotificationDrawer(false);
                        if (user.role === 'mandal') {
                          sessionStorage.setItem('tempProcessId', app.id);
                          setCurrentPage('dashboard');
                        } else {
                          setTrackAppId(app.id);
                          setCurrentPage('citizen-portal');
                        }
                      }}
                      style={{
                        padding: '4px 8px',
                        border: 'none',
                        borderRadius: '4px',
                        backgroundColor: '#991b1b',
                        color: 'white',
                        fontWeight: 600,
                        fontSize: '0.7rem',
                        cursor: 'pointer'
                      }}
                    >
                      Audit File
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => {
              setShowNotificationDrawer(false);
              setCurrentPage('alerts');
            }}
            className="btn btn-outline"
            style={{ width: '100%', marginTop: '16px' }}
          >
            View Alerts Panel
          </button>
        </div>
      )}
    </div>
  );
}
