import React, { useState, useEffect } from 'react';

export default function AlertsPage({ user, setCurrentPage, setTrackAppId, apiBaseUrl }) {
  const [allAlerts, setAllAlerts] = useState([]);
  const [slaAlerts, setSlaAlerts] = useState([]);
  const [thresholdAlerts, setThresholdAlerts] = useState([]);
  const [filteredSlaAlerts, setFilteredSlaAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all'); // all, breached, alert
  const [searchQuery, setSearchQuery] = useState('');

  const loadAlerts = () => {
    setLoading(true);
    let url = `${apiBaseUrl}/api/alerts`;
    if (user.role === 'mandal') {
      url += `?mandal=${encodeURIComponent(user.mandal)}`;
    }

    fetch(url)
      .then(res => res.json())
      .then(data => {
        setAllAlerts(data);
        
        // Differentiate between application SLA alerts and threshold alerts
        const sla = data.filter(item => item.citizenName !== undefined);
        const threshold = data.filter(item => item.message !== undefined);
        
        setSlaAlerts(sla);
        setFilteredSlaAlerts(sla);
        setThresholdAlerts(threshold);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error loading alerts:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadAlerts();
  }, [user, apiBaseUrl]);

  // Apply filters and searches locally to individual SLA alerts
  useEffect(() => {
    let result = [...slaAlerts];

    if (filterType === 'breached') {
      result = result.filter(a => a.slaStatus === 'Breached');
    } else if (filterType === 'alert') {
      result = result.filter(a => a.slaStatus === 'Alert');
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a => 
        a.id.toLowerCase().includes(q) ||
        a.citizenName.toLowerCase().includes(q) ||
        a.mandal.toLowerCase().includes(q) ||
        a.village.toLowerCase().includes(q)
      );
    }

    setFilteredSlaAlerts(result);
  }, [filterType, searchQuery, slaAlerts]);

  const handleResolveAlert = (appId) => {
    if (user.role === 'mandal') {
      sessionStorage.setItem('tempProcessId', appId);
      setCurrentPage('dashboard');
    } else {
      setTrackAppId(appId);
      setCurrentPage('citizen-portal');
    }
  };

  const breachedCount = slaAlerts.filter(a => a.slaStatus === 'Breached').length;
  const warningCount = slaAlerts.filter(a => a.slaStatus === 'Alert').length;

  return (
    <div className="page-container">
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', color: '#073447' }}>SLA Warnings & Proactive Alert Monitor</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Real-time tracking of process delays and threshold breaches across Visakhapatnam villages.
          </p>
        </div>
        <button onClick={loadAlerts} className="btn btn-secondary" style={{ padding: '8px 14px' }}>
          🔄 Refresh Monitor
        </button>
      </div>

      {/* Threshold Alerts Banner Section */}
      {thresholdAlerts.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1rem', color: '#073447', fontWeight: 700, marginBottom: '2px' }}>
            🚨 District Capacity & Backlog Spike Alerts
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
            {thresholdAlerts.map((tAlert) => (
              <div 
                key={tAlert.id} 
                style={{
                  backgroundColor: tAlert.severity === 'Critical' ? '#fef2f2' : '#fffbeb',
                  borderLeft: `5px solid ${tAlert.severity === 'Critical' ? '#ef4444' : '#f59e0b'}`,
                  borderRadius: '6px',
                  padding: '12px 18px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: tAlert.severity === 'Critical' ? '#991b1b' : '#92400e',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span>{tAlert.message}</span>
                <span className="badge" style={{
                  backgroundColor: tAlert.severity === 'Critical' ? '#fee2e2' : '#fef3c7',
                  color: tAlert.severity === 'Critical' ? '#ef4444' : '#d97706',
                  borderColor: tAlert.severity === 'Critical' ? '#fca5a5' : '#fde047',
                  fontSize: '0.75rem'
                }}>
                  {tAlert.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Alert Count Cards */}
      <div className="grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '24px' }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px', borderLeft: '4px solid var(--primary)' }}>
          <div style={{ fontSize: '2rem' }}>🔔</div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Active Delayed Files</span>
            <h3 style={{ fontSize: '1.8rem', lineHeight: 1.1 }}>{slaAlerts.length}</h3>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px', borderLeft: '4px solid var(--danger)', backgroundColor: 'var(--danger-light)' }}>
          <div style={{ fontSize: '2rem' }}>🚨</div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', textTransform: 'uppercase', fontWeight: 700 }}>Breached SLA (Critical)</span>
            <h3 style={{ fontSize: '1.8rem', lineHeight: 1.1, color: 'var(--danger)' }}>{breachedCount}</h3>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '16px', borderLeft: '4px solid var(--warning)', backgroundColor: 'var(--warning-light)' }}>
          <div style={{ fontSize: '2rem' }}>⚠️</div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--warning)', textTransform: 'uppercase', fontWeight: 700 }}>Warning Limit</span>
            <h3 style={{ fontSize: '1.8rem', lineHeight: 1.1, color: 'var(--warning)' }}>{warningCount}</h3>
          </div>
        </div>
      </div>

      {/* Filter and Search Panel */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setFilterType('all')}
              className={`btn ${filterType === 'all' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '8px 16px', fontSize: '0.8rem' }}
            >
              All Alerts ({slaAlerts.length})
            </button>
            <button
              onClick={() => setFilterType('breached')}
              className={`btn ${filterType === 'breached' ? 'btn-danger' : 'btn-outline'}`}
              style={{
                padding: '8px 16px',
                fontSize: '0.8rem',
                backgroundColor: filterType === 'breached' ? 'var(--danger)' : 'transparent',
                color: filterType === 'breached' ? '#ffffff' : 'var(--text-main)'
              }}
            >
              Critical Breached ({breachedCount})
            </button>
            <button
              onClick={() => setFilterType('alert')}
              className={`btn ${filterType === 'alert' ? 'btn-secondary' : 'btn-outline'}`}
              style={{
                padding: '8px 16px',
                fontSize: '0.8rem',
                backgroundColor: filterType === 'alert' ? 'var(--warning)' : 'transparent',
                color: filterType === 'alert' ? '#ffffff' : 'var(--text-main)',
                borderColor: filterType === 'alert' ? 'var(--warning)' : 'var(--border-color)'
              }}
            >
              Warning Limit ({warningCount})
            </button>
          </div>

          <input
            id="alerts-quick-search"
            type="text"
            className="form-control"
            placeholder="Search Citizen, ID or Mandal..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ maxWidth: '300px', marginBottom: 0 }}
          />
        </div>
      </div>

      {/* Alert Listings */}
      <div className="card">
        <h3 style={{ fontSize: '1rem', color: '#073447', marginBottom: '16px' }}>Delayed Applications Tracker</h3>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}><h4>Loading alerts registry...</h4></div>
        ) : filteredSlaAlerts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
            <p>No SLA alert files require attention at this time.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Application ID</th>
                  <th>Citizen Name</th>
                  <th>Mandal & Village</th>
                  <th>Certificate Type</th>
                  <th>SLA Allowed</th>
                  <th>Process Age</th>
                  <th>SLA Deficit</th>
                  <th>Status Severity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSlaAlerts.map(app => {
                  const exceeded = app.daysPassed - app.slaLimit;
                  return (
                    <tr key={app.id}>
                      <td><b>{app.id}</b></td>
                      <td>{app.citizenName}</td>
                      <td>{app.mandal} ({app.village})</td>
                      <td>{app.certificateType}</td>
                      <td>{app.slaLimit} Days</td>
                      <td><b>{app.daysPassed} Days</b></td>
                      <td style={{ color: app.slaStatus === 'Breached' ? 'var(--danger)' : 'var(--warning)', fontWeight: 'bold' }}>
                        {app.slaStatus === 'Breached' ? `+${exceeded} Days Exceeded` : `${app.daysRemaining} Days Left`}
                      </td>
                      <td>
                        <span className={`badge badge-sla-${app.slaStatus.toLowerCase()}`}>
                          {app.slaStatus === 'Breached' ? '🔴 Critical' : '🟡 Warning'}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleResolveAlert(app.id)}
                          className="btn btn-secondary"
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.75rem',
                            backgroundColor: app.slaStatus === 'Breached' ? 'var(--danger-light)' : 'var(--warning-light)',
                            color: app.slaStatus === 'Breached' ? 'var(--danger)' : 'var(--warning)',
                            borderColor: app.slaStatus === 'Breached' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)'
                          }}
                        >
                          {user.role === 'mandal' ? 'Resolve File' : 'Track Audit'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
