import React, { useState } from 'react';

export default function LoginPage({ onLoginSuccess, apiBaseUrl }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Please fill in both username and password fields.');
      return;
    }

    setLoading(true);
    setError('');

    fetch(`${apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username: username.trim(), password })
    })
      .then(res => {
        if (!res.ok) {
          throw new Error('Authentication failed. Check your credentials.');
        }
        return res.json();
      })
      .then(data => {
        setLoading(false);
        if (data.success) {
          onLoginSuccess(data.user);
        } else {
          setError(data.message || 'Login failed.');
        }
      })
      .catch(err => {
        setLoading(false);
        setError(err.message || 'Server connection error.');
      });
  };

  const handleQuickLogin = (user, pass) => {
    setUsername(user);
    setPassword(pass);
    // Simulate submission
    setLoading(true);
    setError('');

    fetch(`${apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username: user, password: pass })
    })
      .then(res => {
        if (!res.ok) throw new Error('Auth failed');
        return res.json();
      })
      .then(data => {
        setLoading(false);
        if (data.success) {
          onLoginSuccess(data.user);
        }
      })
      .catch(err => {
        setLoading(false);
        setError('Error executing quick login.');
      });
  };

  return (
    <div className="page-container" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 'calc(100vh - 120px)',
      maxWidth: '1000px',
      margin: '0 auto'
    }}>
      <div className="grid-2" style={{ width: '100%', alignItems: 'stretch' }}>
        {/* Left Card: Main Form */}
        <div className="card" style={{ padding: '36px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <span style={{ fontSize: '2.5rem' }}>🔐</span>
            <h2 style={{ fontSize: '1.6rem', marginTop: '12px', color: '#073447' }}>Portal Authentication</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
              Access administrative metrics and application workflows.
            </p>
          </div>

          {error && (
            <div style={{
              backgroundColor: 'var(--danger-light)',
              color: 'var(--danger)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 500,
              marginBottom: '20px'
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-username">Portal Username</label>
              <input
                id="login-username"
                type="text"
                className="form-control"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label htmlFor="login-password">System Password</label>
              <input
                id="login-password"
                type="password"
                className="form-control"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12px' }} disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Right Card: Quick simulation */}
        <div className="card" style={{ padding: '36px', backgroundColor: '#f8fafc', borderColor: '#e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ fontSize: '1.2rem', color: '#073447', marginBottom: '8px' }}>Simulation Profiles</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', marginBottom: '20px' }}>
            Select a predefined e-Governance simulation user role to test corresponding features. (Default password: <b>123</b>)
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Collector */}
            <button
              onClick={() => handleQuickLogin('admin', '123')}
              className="btn btn-outline"
              style={{ justifyContent: 'flex-start', padding: '12px', border: '1px solid #d0e7f4', backgroundColor: '#eef7fc' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left' }}>
                <span style={{ fontSize: '1.2rem' }}>🏛️</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#073447' }}>District Administrator</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Collector Sri M. Hari Narayanan</div>
                </div>
              </div>
            </button>

            {/* Tahsildar Bheemili */}
            <button
              onClick={() => handleQuickLogin('mandal_bheemili', '123')}
              className="btn btn-outline"
              style={{ justifyContent: 'flex-start', padding: '12px', border: '1px solid #fff3e0', backgroundColor: '#fff8e1' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left' }}>
                <span style={{ fontSize: '1.2rem' }}>👔</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#b7791f' }}>Mandal Officer - Bheemili</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Tahsildar K. Srinivasa Rao</div>
                </div>
              </div>
            </button>

            {/* Citizen Ramesh */}
            <button
              onClick={() => handleQuickLogin('citizen_ramesh', '123')}
              className="btn btn-outline"
              style={{ justifyContent: 'flex-start', padding: '12px', border: '1px solid #e8f5e9', backgroundColor: '#e8f5e9' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left' }}>
                <span style={{ fontSize: '1.2rem' }}>👤</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#2e7d32' }}>Citizen User - Ramesh</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Village Chippada, Bheemili Mandal</div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
