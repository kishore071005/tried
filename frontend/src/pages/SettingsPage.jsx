import React, { useState, useEffect } from 'react';

export default function SettingsPage({ user, apiBaseUrl }) {
  const [slaSettings, setSlaSettings] = useState({
    'Caste Certificate': 15,
    'Income Certificate': 7,
    'Residence Certificate': 10,
    'EWS Certificate': 30
  });
  
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Preference switches
  const [smsNotification, setSmsNotification] = useState(true);
  const [emailEscalation, setEmailEscalation] = useState(true);
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    fetch(`${apiBaseUrl}/api/settings`)
      .then(res => res.json())
      .then(data => {
        setSlaSettings(data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error loading settings:", err);
        setLoading(false);
      });
  }, [apiBaseUrl]);

  const handleSlaChange = (certType, value) => {
    const newVal = parseInt(value) || 1;
    setSlaSettings(prev => ({
      ...prev,
      [certType]: newVal
    }));
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (user.role !== 'admin') {
      alert('Unauthorized. Only District Administrators can alter SLA targets.');
      return;
    }

    setLoading(true);
    setSaveSuccess(false);

    fetch(`${apiBaseUrl}/api/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(slaSettings)
    })
      .then(res => res.json())
      .then(data => {
        setLoading(false);
        if (data.success) {
          setSaveSuccess(true);
          // Dismiss success message after 3 seconds
          setTimeout(() => setSaveSuccess(false), 3000);
        }
      })
      .catch(err => {
        setLoading(false);
        console.error("Error saving settings:", err);
      });
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="page-container" style={{ maxWidth: '800px' }}>
      <h2 style={{ fontSize: '1.5rem', color: '#073447', marginBottom: '8px' }}>Portal & System Configurations</h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
        Manage Citizen Charter delivery target timelines, notification parameters, and portal interfaces.
      </p>

      {saveSuccess && (
        <div style={{
          backgroundColor: 'var(--success-light)',
          color: 'var(--success)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
          padding: '12px 16px',
          borderRadius: '8px',
          fontWeight: 600,
          fontSize: '0.85rem',
          marginBottom: '20px',
          animation: 'fadeIn 0.2s ease'
        }}>
          ✓ System SLA settings successfully updated across all Revenue Mandal Offices!
        </div>
      )}

      {/* SLA Timelines Panel */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', color: '#073447' }}>Citizen Charter SLA Timelines (Days)</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Set maximum business days allocated for certificate processing before SLA breach escalation.
          </p>
        </div>

        {!isAdmin && (
          <div className="alert-strip warning" style={{ marginBottom: '20px' }}>
            ⚠️ <b>Access Restricted:</b> You are logged in as {user.role === 'mandal' ? 'a Mandal Officer' : 'a Citizen'}. Only the District Collector can modify these target values.
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '20px' }}><h4>Loading settings...</h4></div>
        ) : (
          <form onSubmit={handleSaveSettings}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
              {Object.keys(slaSettings).map(certType => (
                <div key={certType} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px'
                }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{certType}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      id={`sla-input-${certType.replace(/\s+/g, '-').toLowerCase()}`}
                      type="number"
                      min="1"
                      max="90"
                      className="form-control"
                      value={slaSettings[certType]}
                      onChange={(e) => handleSlaChange(certType, e.target.value)}
                      disabled={!isAdmin}
                      style={{ width: '80px', textAlign: 'center', padding: '6px' }}
                    />
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Days</span>
                  </div>
                </div>
              ))}
            </div>

            {isAdmin && (
              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12px' }}>
                Save SLA SLA Timelines
              </button>
            )}
          </form>
        )}
      </div>

      {/* Notifications and Preferences */}
      <div className="card">
        <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', color: '#073447' }}>Alerts & Preferences</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>Configure notification alerts and display interfaces.</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* SMS Notification */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>SMS Notifications to Citizens</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Send progress updates at VRO verification and MRO issuance.</div>
            </div>
            <input
              id="preference-sms"
              type="checkbox"
              checked={smsNotification}
              onChange={(e) => setSmsNotification(e.target.checked)}
              style={{ width: '20px', height: '20px', cursor: 'pointer' }}
            />
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />

          {/* SLA Escalation Email */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>SLA Escalation Mail Triggers</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Trigger automated emails to Collector Office on SLA breaches.</div>
            </div>
            <input
              id="preference-email"
              type="checkbox"
              checked={emailEscalation}
              onChange={(e) => setEmailEscalation(e.target.checked)}
              style={{ width: '20px', height: '20px', cursor: 'pointer' }}
            />
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />

          {/* High Contrast UI Mode */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>High Contrast e-Gov Theme</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Enhance visual contrast of texts and borders.</div>
            </div>
            <input
              id="preference-contrast"
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              style={{ width: '20px', height: '20px', cursor: 'pointer' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
