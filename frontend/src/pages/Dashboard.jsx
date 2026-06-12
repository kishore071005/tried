import React, { useState, useEffect } from 'react';

export default function Dashboard({ user, setCurrentPage, apiBaseUrl }) {
  const [metrics, setMetrics] = useState(null);
  const [pendingApps, setPendingApps] = useState([]);
  const [selectedApp, setSelectedApp] = useState(null);
  const [actionRemarks, setActionRemarks] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('heatmap'); // heatmap, optimizer, forecast
  const [forecastData, setForecastData] = useState(null);
  const [selectedCertType, setSelectedCertType] = useState('');
  const [staffUpdating, setStaffUpdating] = useState(false);

  // Fetch Dashboard metrics and data
  const loadDashboardData = () => {
    setLoading(true);
    let url = `${apiBaseUrl}/api/dashboard/metrics?role=${user.role}`;
    if (user.role === 'citizen') {
      url += `&citizenName=${encodeURIComponent(user.name)}`;
    } else if (user.role === 'mandal') {
      url += `&mandal=${encodeURIComponent(user.mandal)}`;
    }
    
    if (selectedCertType) {
      url += `&certificateType=${encodeURIComponent(selectedCertType)}`;
    }

    fetch(url)
      .then(res => res.json())
      .then(data => {
        setMetrics(data);
        
        // Load pending applications for assessment
        if (user.role === 'mandal') {
          fetch(`${apiBaseUrl}/api/applications?mandal=${encodeURIComponent(user.mandal)}&status=pending`)
            .then(res => res.json())
            .then(apps => {
              setPendingApps(apps);
              setLoading(false);
            })
            .catch(err => {
              console.error("Error loading pending applications:", err);
              setLoading(false);
            });
        } else if (user.role === 'citizen') {
          fetch(`${apiBaseUrl}/api/applications?citizenName=${encodeURIComponent(user.name)}`)
            .then(res => res.json())
            .then(apps => {
              setPendingApps(apps);
              setLoading(false);
            })
            .catch(err => {
              console.error("Error loading citizen applications:", err);
              setLoading(false);
            });
        } else {
          setLoading(false);
        }
      })
      .catch(err => {
        console.error("Error loading dashboard metrics:", err);
        setLoading(false);
      });
  };

  // Fetch forecasting data
  const loadForecastData = () => {
    fetch(`${apiBaseUrl}/api/forecast`)
      .then(res => res.json())
      .then(data => {
        setForecastData(data);
      })
      .catch(err => console.error("Error loading forecasting data:", err));
  };

  useEffect(() => {
    if (user) {
      loadDashboardData();
      if (user.role === 'admin') {
        loadForecastData();
      }
    }
  }, [user, apiBaseUrl, selectedCertType]);

  const handleActionSubmit = (actionType) => {
    if (!selectedApp) return;
    if (!actionRemarks.trim()) {
      alert('Please add assessment remarks before processing.');
      return;
    }

    fetch(`${apiBaseUrl}/api/applications/${selectedApp.id}/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: actionType,
        remarks: actionRemarks.trim(),
        officerName: user.name
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSelectedApp(null);
          setActionRemarks('');
          loadDashboardData();
        }
      })
      .catch(err => console.error("Error updating application:", err));
  };

  // Adjust staff counts in resource optimizer
  const handleAdjustStaff = (mandalName, currentCount, increment) => {
    const newCount = currentCount + increment;
    if (newCount < 1) return;
    
    setStaffUpdating(true);
    fetch(`${apiBaseUrl}/api/mandal-staff`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        mandal: mandalName,
        staffCount: newCount
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          loadDashboardData();
        }
        setStaffUpdating(false);
      })
      .catch(err => {
        console.error("Error updating staff:", err);
        setStaffUpdating(false);
      });
  };

  if (loading || !metrics) {
    return <div className="page-container" style={{ textAlign: 'center', padding: '100px' }}><h3>Loading Dashboard Data...</h3></div>;
  }

  const { cards, mandalPerformance, typeDistribution, recentApplications } = metrics;

  // Generate Resource Allocation Recommendations
  const getWorkloadRecommendations = () => {
    if (!mandalPerformance || mandalPerformance.length === 0) return [];
    
    // Sort mandals by workload (highest first)
    const sortedMandals = [...mandalPerformance].sort((a, b) => b.workload - a.workload);
    const overloaded = sortedMandals.filter(m => m.workload > 8.0);
    const underloaded = sortedMandals.filter(m => m.workload < 3.0 && m.staffCount > 2).reverse(); // lowest workload with spare staff

    const recs = [];
    if (overloaded.length > 0 && underloaded.length > 0) {
      const target = overloaded[0];
      const source = underloaded[0];
      recs.push({
        message: `💡 Optimal Staffing Balance: Shift 1-2 staff members from ${source.mandal} (Workload Index: ${source.workload}) to ${target.mandal} (Workload Index: ${target.workload}) to address backlog spikes.`,
        suggestedShift: {
          from: source.mandal,
          to: target.mandal,
          count: 1
        }
      });
    }

    // High critical volume alert
    const criticalBacklog = sortedMandals.filter(m => m.pending > 80);
    criticalBacklog.forEach(m => {
      recs.push({
        message: `⚠️ Urgent Action: ${m.mandal} has ${m.pending} pending files with only ${m.staffCount} officers. Recommend deploying temporary reserve staff.`,
        mandal: m.mandal
      });
    });

    return recs;
  };

  const recommendations = getWorkloadRecommendations();

  // Helper to color mandals based on workload
  const getWorkloadColor = (workload) => {
    if (workload >= 10.0) return { fill: '#fee2e2', border: '#ef4444', text: '#991b1b', label: 'Overloaded' };
    if (workload >= 5.0) return { fill: '#fef3c7', border: '#f59e0b', text: '#92400e', label: 'Warning' };
    return { fill: '#d1fae5', border: '#10b981', text: '#065f46', label: 'Normal' };
  };

  return (
    <div className="page-container">
      {/* Top filter and header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        marginBottom: '20px',
        gap: '16px'
      }}>
        <div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
            Visakhapatnam District Administration
          </span>
          <h2 style={{ fontSize: '1.4rem', color: '#073447', marginTop: '2px' }}>
            Welcome, {user.name}
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Logged in as <b>{user.designation}</b> {user.mandal ? `| Mandal: ${user.mandal}` : ''}
          </p>
        </div>

        {/* Global filter for certificate type */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label htmlFor="cert-filter" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#073447' }}>Filter Certificate Type:</label>
          <select
            id="cert-filter"
            className="form-control"
            value={selectedCertType}
            onChange={(e) => setSelectedCertType(e.target.value)}
            style={{ width: '220px', marginBottom: 0 }}
          >
            <option value="">All Certificates</option>
            <option value="Caste Certificate">Caste Certificate</option>
            <option value="Income Certificate">Income Certificate</option>
            <option value="Residence Certificate">Residence Certificate</option>
            <option value="EWS Certificate">EWS Certificate</option>
          </select>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card metric-card total">
          <div className="metric-icon">📑</div>
          <div className="metric-info">
            <p>{user.role === 'citizen' ? 'My Applications' : 'Total Submissions'}</p>
            <h3>{cards.total}</h3>
          </div>
        </div>
        <div className="card metric-card approved">
          <div className="metric-icon">✓</div>
          <div className="metric-info">
            <p>Approved / Issued</p>
            <h3>{cards.approved}</h3>
          </div>
        </div>
        <div className="card metric-card pending">
          <div className="metric-icon">⌛</div>
          <div className="metric-info">
            <p>Pending / Backlog</p>
            <h3>{cards.pending}</h3>
          </div>
        </div>
        <div className="card metric-card info" style={{ borderLeft: '4px solid var(--info)', backgroundColor: 'var(--info-light)' }}>
          <div className="metric-icon" style={{ color: 'var(--info)' }}>🕒</div>
          <div className="metric-info">
            <p>Avg Process Time</p>
            <h3 style={{ color: 'var(--info)' }}>{cards.avgProcessingTime} Days</h3>
          </div>
        </div>
      </div>

      {/* ADMIN WORKSPACE LAYOUT */}
      {user.role === 'admin' && (
        <>
          {/* Sub Navigation Tabs for Analytics */}
          <div style={{ display: 'flex', gap: '10px', borderBottom: '2px solid #e2e8f0', marginBottom: '20px' }}>
            <button
              onClick={() => setActiveTab('heatmap')}
              style={{
                padding: '10px 16px',
                background: 'none',
                border: 'none',
                fontWeight: 600,
                cursor: 'pointer',
                color: activeTab === 'heatmap' ? 'var(--primary)' : 'var(--text-muted)',
                borderBottom: activeTab === 'heatmap' ? '3px solid var(--primary)' : '3px solid transparent'
              }}
            >
              🗺️ Mandal Heatmap Monitor
            </button>
            <button
              onClick={() => setActiveTab('optimizer')}
              style={{
                padding: '10px 16px',
                background: 'none',
                border: 'none',
                fontWeight: 600,
                cursor: 'pointer',
                color: activeTab === 'optimizer' ? 'var(--primary)' : 'var(--text-muted)',
                borderBottom: activeTab === 'optimizer' ? '3px solid var(--primary)' : '3px solid transparent'
              }}
            >
              ⚙️ Resource Workload Optimizer
            </button>
            <button
              onClick={() => setActiveTab('forecast')}
              style={{
                padding: '10px 16px',
                background: 'none',
                border: 'none',
                fontWeight: 600,
                cursor: 'pointer',
                color: activeTab === 'forecast' ? 'var(--primary)' : 'var(--text-muted)',
                borderBottom: activeTab === 'forecast' ? '3px solid var(--primary)' : '3px solid transparent'
              }}
            >
              📈 Seasonal Demand Forecast
            </button>
          </div>

          {/* Tab 1: Heatmap SVG Map */}
          {activeTab === 'heatmap' && (
            <div className="grid-3" style={{ gridTemplateColumns: '1.8fr 1.2fr', gap: '24px', alignItems: 'start', marginBottom: '24px' }}>
              <div className="card">
                <h3 style={{ fontSize: '1.1rem', marginBottom: '4px' }}>Visakhapatnam District Mandal Map</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  Interactive color-coded heat map representing real-time officer workload index. Click on a mandal to view details.
                </p>

                {/* SVG MAP */}
                <div style={{ textAlign: 'center', backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <svg viewBox="0 0 540 250" style={{ width: '100%', height: 'auto', maxHeight: '320px' }}>
                    {/* Render Stylized topological Map of Visakhapatnam Mandals */}
                    {mandalPerformance.map((item) => {
                      // Stylized coordinates configuration
                      const placements = {
                        'Padmanabham': { x: 140, y: 20, w: 110, h: 45 },
                        'Anandapuram': { x: 270, y: 20, w: 120, h: 45 },
                        'Bheemunipatnam': { x: 400, y: 60, w: 125, h: 45 },
                        'Pendurthi': { x: 50, y: 85, w: 110, h: 45 },
                        'Visakhapatnam Rural': { x: 230, y: 85, w: 150, h: 45 },
                        'Gajuwaka': { x: 70, y: 160, w: 115, h: 45 },
                        'Visakhapatnam Urban': { x: 240, y: 160, w: 155, h: 45 }
                      };
                      
                      const layout = placements[item.mandal] || { x: 20, y: 20, w: 100, h: 40 };
                      const colorInfo = getWorkloadColor(item.workload);

                      return (
                        <g 
                          key={item.mandal} 
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setActiveTab('optimizer');
                          }}
                        >
                          <rect
                            x={layout.x}
                            y={layout.y}
                            width={layout.w}
                            height={layout.h}
                            rx="8"
                            fill={colorInfo.fill}
                            stroke={colorInfo.border}
                            strokeWidth="2.5"
                            style={{ transition: 'all 0.2s ease-in-out' }}
                          />
                          {/* Mandal name label */}
                          <text 
                            x={layout.x + layout.w / 2} 
                            y={layout.y + 18} 
                            textAnchor="middle" 
                            style={{ 
                              fontSize: '9.5px', 
                              fontWeight: 700, 
                              fill: '#073447', 
                              fontFamily: 'Inter, sans-serif' 
                            }}
                          >
                            {item.mandal}
                          </text>
                          {/* Details label */}
                          <text 
                            x={layout.x + layout.w / 2} 
                            y={layout.y + 34} 
                            textAnchor="middle" 
                            style={{ 
                              fontSize: '8px', 
                              fontWeight: 600, 
                              fill: colorInfo.text,
                              fontFamily: 'Inter, sans-serif' 
                            }}
                          >
                            Pending: {item.pending} | WL: {item.workload}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                
                {/* Legend */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '24px', marginTop: '16px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: '#d1fae5', border: '1.5px solid #10b981' }} />
                    <span>Normal (WL &lt; 5.0)</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: '#fef3c7', border: '1.5px solid #f59e0b' }} />
                    <span>Warning (WL 5.0 - 10.0)</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: '#fee2e2', border: '1.5px solid #ef4444' }} />
                    <span>Overloaded (WL &ge; 10.0)</span>
                  </div>
                </div>
              </div>

              {/* Right Panel: Heatmap Sidebar metrics summary */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="card">
                  <h4 style={{ fontSize: '1rem', marginBottom: '12px', color: '#073447' }}>Mandal Heatmap Metrics</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {mandalPerformance.map(m => {
                      const colorInfo = getWorkloadColor(m.workload);
                      return (
                        <div key={m.mandal} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                          <div>
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block' }}>{m.mandal}</span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Staff count: {m.staffCount}</span>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="badge" style={{ backgroundColor: colorInfo.fill, color: colorInfo.text, border: `1px solid ${colorInfo.border}`, fontSize: '0.75rem' }}>
                              WL: {m.workload}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Resource Workload Optimizer */}
          {activeTab === 'optimizer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '24px' }}>
              {/* Recommendations banner */}
              {recommendations.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {recommendations.map((rec, i) => (
                    <div 
                      key={i} 
                      style={{ 
                        backgroundColor: rec.message.includes('💡') ? 'var(--primary-light)' : 'var(--warning-light)', 
                        borderLeft: `5px solid ${rec.message.includes('💡') ? 'var(--primary)' : 'var(--warning)'}`,
                        padding: '12px 18px', 
                        borderRadius: '6px',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        color: rec.message.includes('💡') ? '#1e3a8a' : '#92400e',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <span>{rec.message}</span>
                      {rec.suggestedShift && (
                        <button
                          onClick={() => {
                            // Apply recommendation automatically
                            const { from, to } = rec.suggestedShift;
                            const fromMandal = mandalPerformance.find(m => m.mandal === from);
                            const toMandal = mandalPerformance.find(m => m.mandal === to);
                            if (fromMandal && toMandal) {
                              handleAdjustStaff(from, fromMandal.staffCount, -1);
                              handleAdjustStaff(to, toMandal.staffCount, 1);
                            }
                          }}
                          disabled={staffUpdating}
                          className="btn btn-primary"
                          style={{ padding: '6px 12px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                        >
                          Auto Apply Balance
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Staff and Workload Optimizer Grid */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ fontSize: '1.1rem' }}>Mandal Staff Capacity & Workload Balance</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Workload Index is calculated as: <code>Workload = Backlog (Pending Files) ÷ Current Staff count</code>.</p>
                  </div>
                  {staffUpdating && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Updating staff allocation...</span>}
                </div>

                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Mandal Revenue Office</th>
                        <th>Pending Backlog</th>
                        <th>Current Staff Size</th>
                        <th>Workload Index</th>
                        <th>Capacity Status</th>
                        <th>Staff Redistribution Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mandalPerformance.map(m => {
                        const statusColor = getWorkloadColor(m.workload);
                        return (
                          <tr key={m.mandal}>
                            <td><b>{m.mandal}</b></td>
                            <td><span className="badge badge-pending" style={{ fontSize: '0.8rem' }}>{m.pending} Files</span></td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <b>{m.staffCount}</b>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Officers</span>
                              </div>
                            </td>
                            <td>
                              <span style={{ fontWeight: 700, color: statusColor.text }}>{m.workload}</span>
                            </td>
                            <td>
                              <span className="badge" style={{ backgroundColor: statusColor.fill, color: statusColor.text, border: `1px solid ${statusColor.border}`, fontSize: '0.75rem' }}>
                                {statusColor.label}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  onClick={() => handleAdjustStaff(m.mandal, m.staffCount, -1)}
                                  disabled={m.staffCount <= 1 || staffUpdating}
                                  className="btn btn-outline"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem', minWidth: '32px', backgroundColor: '#ffffff' }}
                                >
                                  -
                                </button>
                                <button
                                  onClick={() => handleAdjustStaff(m.mandal, m.staffCount, 1)}
                                  disabled={staffUpdating}
                                  className="btn btn-outline"
                                  style={{ padding: '4px 10px', fontSize: '0.75rem', minWidth: '32px', backgroundColor: '#ffffff' }}
                                >
                                  +
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Seasonal Demand Forecast */}
          {activeTab === 'forecast' && (
            <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', gap: '24px', alignItems: 'start', marginBottom: '24px' }}>
              {/* Line Chart */}
              <div className="card">
                <h3 style={{ fontSize: '1.1rem', marginBottom: '4px' }}>3-Month Certificate Demand Projections</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  Actual submissions history vs dynamic predictions modeled with Multiplicative Seasonal Decomposition (Holt-Winters).
                </p>

                {forecastData ? (
                  <div style={{ backgroundColor: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    {/* SVG Line Chart */}
                    <svg viewBox="0 0 500 220" style={{ width: '100%', height: 'auto', maxHeight: '250px' }}>
                      {/* Grid Lines */}
                      <line x1="40" y1="30" x2="480" y2="30" className="chart-grid-line" />
                      <line x1="40" y1="80" x2="480" y2="80" className="chart-grid-line" />
                      <line x1="40" y1="130" x2="480" y2="130" className="chart-grid-line" />
                      <line x1="40" y1="180" x2="480" y2="180" className="chart-grid-line" />
                      <line x1="40" y1="180" x2="480" y2="180" className="chart-axis-line" />
                      <line x1="40" y1="30" x2="40" y2="180" className="chart-axis-line" />

                      {/* Line Plotting */}
                      {(() => {
                        const historyPoints = forecastData.history.slice(-8); // Show last 8 months
                        const forecastPoints = forecastData.forecast; // Next 3 months
                        const allPoints = [...historyPoints, ...forecastPoints];
                        
                        const maxVal = Math.max(...allPoints.map(p => p.count), 100);
                        const minVal = 0;
                        const range = maxVal - minVal;
                        
                        const getX = (idx) => 40 + idx * (440 / (allPoints.length - 1));
                        const getY = (count) => 180 - ((count - minVal) / range) * 150;

                        // Create path strings
                        let historyPath = "";
                        let forecastPath = "";
                        
                        historyPoints.forEach((p, idx) => {
                          const x = getX(idx);
                          const y = getY(p.count);
                          if (idx === 0) historyPath += `M ${x} ${y}`;
                          else historyPath += ` L ${x} ${y}`;
                        });

                        forecastPoints.forEach((p, idx) => {
                          const allIdx = historyPoints.length - 1 + idx;
                          const x = getX(allIdx);
                          const y = getY(p.count);
                          if (idx === 0) forecastPath += `M ${getX(historyPoints.length - 1)} ${getY(historyPoints[historyPoints.length - 1].count)} L ${x} ${y}`;
                          else forecastPath += ` L ${x} ${y}`;
                        });

                        return (
                          <g>
                            {/* History Line */}
                            <path d={historyPath} fill="none" stroke="var(--primary)" strokeWidth="3.5" />
                            {/* Forecast Line */}
                            <path d={forecastPath} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeDasharray="5,5" />

                            {/* Data points */}
                            {allPoints.map((p, idx) => {
                              const x = getX(idx);
                              const y = getY(p.count);
                              return (
                                <g key={idx}>
                                  <circle 
                                    cx={x} 
                                    cy={y} 
                                    r="4.5" 
                                    fill={p.isForecast ? '#d97706' : 'var(--primary)'} 
                                    stroke="#ffffff" 
                                    strokeWidth="1.5" 
                                  />
                                  {/* Tooltip value */}
                                  <text x={x} y={y - 8} textAnchor="middle" style={{ fontSize: '7.5px', fontWeight: 'bold', fill: '#1e293b' }}>
                                    {p.count}
                                  </text>
                                  {/* Month label */}
                                  {idx % 2 === 0 && (
                                    <text x={x} y="196" textAnchor="middle" style={{ fontSize: '7.5px', fill: 'var(--text-muted)' }}>
                                      {p.label}
                                    </text>
                                  )}
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()}
                    </svg>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '14px', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: '12px', height: '3px', backgroundColor: 'var(--primary)' }} />
                        <span>Historical Submissions</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: '12px', height: '3px', borderTop: '3px dashed #f59e0b' }} />
                        <span>Forecast Projection (Dashed)</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>Loading projections model...</div>
                )}
              </div>

              {/* Forecast Explanatory Sidebar */}
              <div className="card" style={{ height: '100%' }}>
                <h4 style={{ fontSize: '1rem', color: '#073447', marginBottom: '8px' }}>Seasonal Factors Analysis</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.8rem', color: '#334155' }}>
                  <div style={{ backgroundColor: '#eff6ff', padding: '10px', borderRadius: '6px', borderLeft: '3px solid #2563eb' }}>
                    <b>🎓 March - May Spikes:</b>
                    <p style={{ marginTop: '2px' }}>School admissions and board exam periods cause a ~1.8x increase in Caste and Income certificate requests.</p>
                  </div>
                  <div style={{ backgroundColor: '#f0fdf4', padding: '10px', borderRadius: '6px', borderLeft: '3px solid #16a34a' }}>
                    <b>💼 July - September Spikes:</b>
                    <p style={{ marginTop: '2px' }}>Public sector recruitments and university enrollment deadlines yield a ~1.5x increase in EWS and Residence certificates.</p>
                  </div>
                  <div style={{ backgroundColor: '#fcf8e3', padding: '10px', borderRadius: '6px', borderLeft: '3px solid #f1a139', color: '#8a6d3b' }}>
                    <b>⚙️ Baseline Adjustments:</b>
                    <p style={{ marginTop: '2px' }}>The model isolates these recurring trends to project smooth staffing guidelines ahead of time.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* OFFICER ASSESSMENT VIEW */}
      {user.role === 'mandal' && (
        <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start', gap: '24px' }}>
          {/* Left Column: List of Pending applications */}
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '16px' }}>Applications Awaiting Assessment ({pendingApps.length})</h3>
            
            {pendingApps.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                <span style={{ fontSize: '2rem' }}>🎉</span>
                <p style={{ marginTop: '8px' }}>No pending applications under review for {user.mandal} Mandal!</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Application ID</th>
                      <th>Citizen Name</th>
                      <th>Village</th>
                      <th>Service Type</th>
                      <th>SLA Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApps.map(app => (
                      <tr key={app.id}>
                        <td><b>{app.id}</b></td>
                        <td>{app.citizenName}</td>
                        <td>{app.village}</td>
                        <td>{app.certificateType}</td>
                        <td>
                          <span className={`badge badge-sla-${app.slaStatus.toLowerCase()}`}>
                            {app.slaStatus} ({app.daysPassed}d)
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              setSelectedApp(app);
                              setActionRemarks('');
                            }}
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                          >
                            Assess File
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Column: Assessment Action Panel */}
          <div>
            {selectedApp ? (
              <div className="card" style={{ border: '2px solid var(--primary)', animation: 'fadeIn 0.3s ease' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '12px', color: 'var(--primary)' }}>Application Assessment</h3>
                
                <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                  <div style={{ marginBottom: '6px' }}><b>ID:</b> {selectedApp.id}</div>
                  <div style={{ marginBottom: '6px' }}><b>Citizen:</b> {selectedApp.citizenName}</div>
                  <div style={{ marginBottom: '6px' }}><b>Mandal/Village:</b> {selectedApp.mandal} / {selectedApp.village}</div>
                  <div style={{ marginBottom: '6px' }}><b>Certificate:</b> {selectedApp.certificateType}</div>
                  <div style={{ marginBottom: '6px' }}><b>Applied Date:</b> {selectedApp.appliedDate}</div>
                  <div><b>Attachments:</b>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {selectedApp.attachments.map((file, i) => (
                        <span key={i} style={{ fontSize: '0.75rem', backgroundColor: '#e2e8f0', padding: '2px 6px', borderRadius: '4px' }}>
                          📄 {file}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="assessment-remarks">Verification & Field Remarks</label>
                  <textarea
                    id="assessment-remarks"
                    className="form-control"
                    rows="3"
                    placeholder="Enter review comments or reasons for action..."
                    value={actionRemarks}
                    onChange={(e) => setActionRemarks(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button onClick={() => handleActionSubmit('Approve')} className="btn btn-primary" style={{ backgroundColor: 'var(--success)', color: 'white', border: 'none' }}>
                    ✓ Approve & Issue Certificate
                  </button>
                  <button onClick={() => handleActionSubmit('Clarification')} className="btn btn-secondary">
                    ❓ Request Citizen Clarification
                  </button>
                  <button onClick={() => handleActionSubmit('Reject')} className="btn btn-danger">
                    ✕ Reject Application
                  </button>
                  <button onClick={() => setSelectedApp(null)} className="btn btn-outline" style={{ marginTop: '8px' }}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                <span style={{ fontSize: '2rem' }}>📁</span>
                <h4 style={{ marginTop: '8px', fontSize: '1rem' }}>No File Selected</h4>
                <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>Select an application from the pending review list to process its approval or rejection.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CITIZEN WORKSPACE VIEW */}
      {user.role === 'citizen' && (
        <div className="grid-3" style={{ gridTemplateColumns: '1.2fr 1.8fr', gap: '24px', alignItems: 'start' }}>
          {/* Apply Shortcut */}
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '12px' }}>Request New Certificate</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
              Fill in information and upload verified files to submit caste, income, residence, or EWS claims.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button onClick={() => setCurrentPage('citizen-portal')} className="btn btn-primary" style={{ justifyContent: 'flex-start' }}>
                ✍️ Apply for Caste Certificate
              </button>
              <button onClick={() => setCurrentPage('citizen-portal')} className="btn btn-primary" style={{ justifyContent: 'flex-start', backgroundColor: '#10b981' }}>
                ✍️ Apply for Income Certificate
              </button>
              <button onClick={() => setCurrentPage('citizen-portal')} className="btn btn-primary" style={{ justifyContent: 'flex-start', backgroundColor: '#f1a139', color: '#073447' }}>
                ✍️ Apply for Residence Certificate
              </button>
              <button onClick={() => setCurrentPage('citizen-portal')} className="btn btn-primary" style={{ justifyContent: 'flex-start', backgroundColor: '#3b82f6' }}>
                ✍️ Apply for EWS Certificate
              </button>
            </div>
          </div>

          {/* My Applications */}
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '16px' }}>My Active & Issued Certificates</h3>
            {pendingApps.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                <p>You have not submitted any certificate requests yet.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Application ID</th>
                      <th>Certificate Type</th>
                      <th>Applied Date</th>
                      <th>Workflow Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApps.map(app => (
                      <tr key={app.id}>
                        <td><b>{app.id}</b></td>
                        <td>{app.certificateType}</td>
                        <td>{app.appliedDate}</td>
                        <td>
                          <span className={`badge badge-${app.status === 'Approved' ? 'approved' : app.status === 'Rejected' ? 'rejected' : app.status === 'Action Required' ? 'action' : 'pending'}`}>
                            {app.status}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              sessionStorage.setItem('tempTrackId', app.id);
                              setCurrentPage('citizen-portal');
                            }}
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                          >
                            Track Lifecycle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
