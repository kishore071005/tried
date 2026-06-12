import React, { useState, useEffect } from 'react';

export default function LandingPage({ setCurrentPage, setTrackAppId, apiBaseUrl }) {
  const [stats, setStats] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });
  const [searchId, setSearchId] = useState('');
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    fetch(`${apiBaseUrl}/api/dashboard/metrics?role=admin`)
      .then(res => res.json())
      .then(data => {
        if (data && data.cards) {
          setStats(data.cards);
        }
      })
      .catch(err => console.error("Error loading landing statistics:", err));
  }, [apiBaseUrl]);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (!searchId.trim()) {
      setSearchError('Please enter a valid Application Tracking ID.');
      return;
    }
    
    // Quick check format
    if (!searchId.toUpperCase().startsWith('AP-VSP-2026-')) {
      setSearchError('Invalid ID format. Ex: AP-VSP-2026-0002');
      return;
    }

    setSearchError('');
    setTrackAppId(searchId.toUpperCase().trim());
    setCurrentPage('citizen-portal');
  };

  return (
    <div className="page-container" style={{ maxWidth: '1200px' }}>
      {/* Hero Header Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #073447 0%, #0b4f6c 100%)',
        color: '#ffffff',
        padding: '50px 40px',
        borderRadius: '20px',
        marginBottom: '32px',
        boxShadow: 'var(--shadow-lg)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Decorative background circle */}
        <div style={{
          position: 'absolute',
          bottom: '-50px',
          right: '-50px',
          width: '250px',
          height: '250px',
          borderRadius: '50%',
          backgroundColor: 'rgba(241, 161, 57, 0.1)',
          pointerEvents: 'none'
        }} />
        
        <div style={{ maxWidth: '750px', position: 'relative', zIndex: 2 }}>
          <span style={{
            backgroundColor: '#f1a139',
            color: '#073447',
            padding: '4px 12px',
            borderRadius: '50px',
            fontSize: '0.75rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            display: 'inline-block',
            marginBottom: '16px'
          }}>
            District Administration e-Governance
          </span>
          <h1 style={{ color: '#ffffff', fontSize: '2.5rem', fontWeight: 800, lineHeight: 1.2, marginBottom: 12 }}>
            Visakhapatnam District Certificate Portal
          </h1>
          <p style={{ color: '#cce0eb', fontSize: '1.05rem', lineHeight: 1.6, marginBottom: 24 }}>
            Monitor, issue, and verify Caste, Income, Residence, and EWS certificates. Driven by automated SLA-tracking to guarantee transparent and fast delivery of citizen services.
          </p>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <button onClick={() => setCurrentPage('citizen-portal')} className="btn btn-primary" style={{ backgroundColor: '#f1a139', color: '#073447', border: 'none', fontWeight: 700 }}>
              Apply for Certificates
            </button>
            <button onClick={() => setCurrentPage('login')} className="btn btn-secondary" style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)' }}>
              Officer Access Portal
            </button>
          </div>
        </div>
      </div>

      {/* Statistics Section */}
      <h2 style={{ fontSize: '1.5rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '24px', height: '24px', color: '#0b4f6c' }}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 1 0 7.5 7.5h-7.5V6Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0 0 13.5 3v7.5Z" />
        </svg>
        District Efficiency Dashboard
      </h2>
      <div className="grid-4" style={{ marginBottom: '40px' }}>
        <div className="card metric-card total">
          <div className="metric-icon">📑</div>
          <div className="metric-info">
            <p>Total Submissions</p>
            <h3>{stats.total}</h3>
          </div>
        </div>
        <div className="card metric-card approved">
          <div className="metric-icon">✓</div>
          <div className="metric-info">
            <p>Approved / Issued</p>
            <h3>{stats.approved}</h3>
          </div>
        </div>
        <div className="card metric-card pending">
          <div className="metric-icon">⌛</div>
          <div className="metric-info">
            <p>In Review</p>
            <h3>{stats.pending}</h3>
          </div>
        </div>
        <div className="card metric-card rejected">
          <div className="metric-icon">✕</div>
          <div className="metric-info">
            <p>Rejected</p>
            <h3>{stats.rejected}</h3>
          </div>
        </div>
      </div>

      {/* Central Portal Content Grid */}
      <div className="grid-2" style={{ marginBottom: '40px' }}>
        {/* Track Application Panel */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '12px', color: '#073447', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '20px', height: '20px', color: '#f1a139' }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 15.75l-2.489-2.489m0 0a3.375 3.375 0 10-4.773-4.773 3.375 3.375 0 004.774 4.774zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Track Certificate Status
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            Citizens can search the status of their certificate requests at any time. Simply enter the application tracking number issued during online submission.
          </p>
          <form onSubmit={handleTrackSubmit}>
            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label htmlFor="landing-track-id">Application ID</label>
              <input 
                id="landing-track-id"
                type="text" 
                className="form-control" 
                placeholder="e.g. AP-VSP-2026-0002"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                style={{ fontSize: '1rem', padding: '12px' }}
              />
              {searchError && (
                <div style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '6px', fontWeight: 500 }}>
                  {searchError}
                </div>
              )}
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Verify Status Timeline
            </button>
          </form>
        </div>

        {/* SLA Information Panel */}
        <div className="card">
          <h3 style={{ fontSize: '1.25rem', marginBottom: '12px', color: '#073447', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '20px', height: '20px', color: '#10b981' }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Service Level Agreements (SLA)
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '16px' }}>
            All applications are automatically monitored against Citizen Charter delivery timelines. Alerts are routed to Tahsildars if limits are breached.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Caste Certificate</span>
              <span className="badge badge-sla-normal">15 Days SLA</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Income Certificate</span>
              <span className="badge badge-sla-normal" style={{ color: '#d97706', backgroundColor: '#fef3c7', borderColor: 'rgba(217,119,6,0.2)' }}>7 Days SLA</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Residence Certificate</span>
              <span className="badge badge-sla-normal">10 Days SLA</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>EWS Certificate</span>
              <span className="badge badge-sla-normal" style={{ color: '#2563eb', backgroundColor: '#dbeafe', borderColor: 'rgba(37,99,235,0.2)' }}>30 Days SLA</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
