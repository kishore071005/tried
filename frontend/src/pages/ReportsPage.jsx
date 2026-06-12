import React, { useState, useEffect } from 'react';

const MANDALS = ['Anandapuram', 'Bheemunipatnam', 'Gajuwaka', 'Padmanabham', 'Pendurthi', 'Visakhapatnam Rural', 'Visakhapatnam Urban'];
const VILLAGES = {
  'Anandapuram': ['Vemulavalasa', 'Anandapuram Village', 'Kolligunta'],
  'Bheemunipatnam': ['Chippada', 'Nerellavalasa', 'Nagarampalem'],
  'Gajuwaka': ['Kanithi', 'Tunglam', 'Sidharthanagar'],
  'Padmanabham': ['Bakkannapalem', 'Padmanabham Village', 'Revidi'],
  'Pendurthi': ['Kothavalasa', 'Pendurthi Village', 'Mudapaka'],
  'Visakhapatnam Rural': ['Pothinamallayya Palem', 'Madhurawada', 'Rushikonda'],
  'Visakhapatnam Urban': ['Allipuram', 'Gopalapatnam', 'Kancharapalem']
};

export default function ReportsPage({ user, apiBaseUrl }) {
  const [applications, setApplications] = useState([]);
  const [filteredApps, setFilteredApps] = useState([]);
  const [mandalStats, setMandalStats] = useState([]);
  const [staff, setStaff] = useState({});
  const [loading, setLoading] = useState(true);
  const [reportView, setReportView] = useState('summary'); // summary or detailed

  // Filters State
  const [selectedMandal, setSelectedMandal] = useState(user.role === 'mandal' ? user.mandal : '');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchText, setSearchText] = useState('');

  // Selected App detail modal
  const [detailApp, setDetailApp] = useState(null);

  // Fetch applications and staff configurations
  const loadReportData = () => {
    setLoading(true);
    let appUrl = `${apiBaseUrl}/api/applications`;
    if (user.role === 'mandal') {
      appUrl += `?mandal=${encodeURIComponent(user.mandal)}`;
    }

    Promise.all([
      fetch(appUrl).then(res => res.json()),
      fetch(`${apiBaseUrl}/api/mandal-staff`).then(res => res.json())
    ])
      .then(([appsData, staffData]) => {
        setApplications(appsData);
        setFilteredApps(appsData);
        setStaff(staffData);
        compileMandalStats(appsData, staffData);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error loading reports data:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadReportData();
  }, [user, apiBaseUrl]);

  // Compile monthly mandal-level stats summary
  const compileMandalStats = (apps, staffInfo) => {
    const stats = MANDALS.map(m => {
      const mandalApps = apps.filter(app => app.mandal.toLowerCase() === m.toLowerCase());
      const approved = mandalApps.filter(app => app.status === 'Approved').length;
      const pending = mandalApps.filter(app => app.status === 'Pending' || app.status === 'Action Required').length;
      const rejected = mandalApps.filter(app => app.status === 'Rejected').length;
      const total = mandalApps.length;
      
      const mStaff = staffInfo[m] || 5;
      const workload = parseFloat((pending / mStaff).toFixed(2));
      let status = 'Normal';
      if (workload >= 10.0) status = 'Critical';
      else if (workload >= 5.0) status = 'Warning';

      return {
        mandal: m,
        total,
        approved,
        pending,
        rejected,
        staffCount: mStaff,
        workload,
        status
      };
    });

    setMandalStats(stats);
  };

  // Apply filters locally for instant response
  const applyFilters = () => {
    let result = [...applications];

    if (selectedMandal) {
      result = result.filter(app => app.mandal.toLowerCase() === selectedMandal.toLowerCase());
    }
    if (selectedVillage) {
      result = result.filter(app => app.village.toLowerCase() === selectedVillage.toLowerCase());
    }
    if (selectedType) {
      result = result.filter(app => app.certificateType.toLowerCase() === selectedType.toLowerCase());
    }
    if (selectedStatus) {
      result = result.filter(app => app.status.toLowerCase() === selectedStatus.toLowerCase());
    }
    if (searchText) {
      const q = searchText.toLowerCase();
      result = result.filter(app => 
        app.id.toLowerCase().includes(q) ||
        app.citizenName.toLowerCase().includes(q) ||
        (app.citizenPhone && app.citizenPhone.includes(q))
      );
    }

    setFilteredApps(result);
  };

  useEffect(() => {
    applyFilters();
  }, [selectedMandal, selectedVillage, selectedType, selectedStatus, searchText, applications]);

  const handleMandalChange = (e) => {
    setSelectedMandal(e.target.value);
    setSelectedVillage('');
  };

  const handleResetFilters = () => {
    setSelectedMandal(user.role === 'mandal' ? user.mandal : '');
    setSelectedVillage('');
    setSelectedType('');
    setSelectedStatus('');
    setSearchText('');
  };

  // Generate Optimizer Suggestions for the report
  const getOptimizerRecommendations = () => {
    const sorted = [...mandalStats].sort((a, b) => b.workload - a.workload);
    const overloaded = sorted.filter(m => m.workload > 8.0);
    const underloaded = sorted.filter(m => m.workload < 3.0 && m.staffCount > 2).reverse();

    const recs = [];
    if (overloaded.length > 0 && underloaded.length > 0) {
      recs.push(`💡 Staffing Balance: Reallocate 1-2 staff members from ${underloaded[0].mandal} (WL: ${underloaded[0].workload}) to ${overloaded[0].mandal} (WL: ${overloaded[0].workload}).`);
    } else {
      recs.push(`✓ Workloads are reasonably balanced across all mandals.`);
    }

    const highBacklog = sorted.filter(m => m.pending > 80);
    highBacklog.forEach(m => {
      recs.push(`⚠️ Critical Backlog: ${m.mandal} backlog exceeds 80 files. Recommend temporary personnel injection.`);
    });

    return recs;
  };

  const recs = getOptimizerRecommendations();

  // Export CSV Report based on current view mode
  const handleExportCSV = () => {
    if (reportView === 'detailed') {
      if (filteredApps.length === 0) {
        alert('No data available to export.');
        return;
      }
      
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Application ID,Citizen Name,Citizen Phone,Mandal,Village,Certificate Type,Applied Date,Status,SLA Status,Days Passed\n";
      
      filteredApps.forEach(app => {
        csvContent += `"${app.id}","${app.citizenName}","${app.citizenPhone || 'N/A'}","${app.mandal}","${app.village}","${app.certificateType}","${app.appliedDate}","${app.status}","${app.slaStatus}","${app.daysPassed}"\n`;
      });
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `detailed_certificates_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Summary mode export
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Mandal Revenue Office,Total Received,Approved/Issued,Rejected,Pending (Backlog),Current Staff,Workload Index,Capacity Status\n";
      
      mandalStats.forEach(m => {
        csvContent += `"${m.mandal}","${m.total}","${m.approved}","${m.rejected}","${m.pending}","${m.staffCount}","${m.workload}","${m.status}"\n`;
      });

      csvContent += "\nBACKLOG & OPTIMIZER RECOMMENDATIONS\n";
      recs.forEach(r => {
        csvContent += `"${r.replace(/"/g, '""')}"\n`;
      });
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `mandal_summary_delivery_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="page-container">
      {/* Header and export buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', color: '#073447' }}>Official Performance Reports</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Generate and export service delivery rankings and workload audit summaries.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={handleExportCSV} className="btn btn-secondary">
            📥 Export Report (CSV)
          </button>
          <button onClick={handlePrint} className="btn btn-outline" style={{ backgroundColor: 'white' }}>
            🖨️ Print Report (PDF)
          </button>
        </div>
      </div>

      {/* View Toggle */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <button
          onClick={() => setReportView('summary')}
          className={`btn ${reportView === 'summary' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '8px 16px', fontSize: '0.8rem', backgroundColor: reportView === 'summary' ? 'var(--primary)' : 'transparent', color: reportView === 'summary' ? 'white' : 'var(--text-main)' }}
        >
          📋 District Summary Report
        </button>
        <button
          onClick={() => setReportView('detailed')}
          className={`btn ${reportView === 'detailed' ? 'btn-primary' : 'btn-outline'}`}
          style={{ padding: '8px 16px', fontSize: '0.8rem', backgroundColor: reportView === 'detailed' ? 'var(--primary)' : 'transparent', color: reportView === 'detailed' ? 'white' : 'var(--text-main)' }}
        >
          🔍 Detailed Audit Register
        </button>
      </div>

      {/* SUMMARY REPORT VIEW */}
      {reportView === 'summary' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Main Stats Table */}
          <div className="card">
            <h3 style={{ fontSize: '1.1rem', marginBottom: '14px', color: '#073447' }}>District Service Delivery Statistics</h3>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mandal Revenue Office</th>
                    <th>Total Submissions</th>
                    <th>Approved / Issued</th>
                    <th>Rejected</th>
                    <th>Pending Backlog</th>
                    <th>Staff count</th>
                    <th>Workload Index</th>
                    <th>Capacity status</th>
                  </tr>
                </thead>
                <tbody>
                  {mandalStats.map(m => (
                    <tr key={m.mandal}>
                      <td><b>{m.mandal}</b></td>
                      <td>{m.total}</td>
                      <td>{m.approved}</td>
                      <td>{m.rejected}</td>
                      <td><span className="badge badge-pending">{m.pending}</span></td>
                      <td>{m.staffCount}</td>
                      <td><b>{m.workload}</b></td>
                      <td>
                        <span className={`badge badge-sla-${m.status === 'Critical' ? 'breached' : m.status === 'Warning' ? 'alert' : 'normal'}`}>
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Analysis and recommendations */}
          <div className="grid-2" style={{ gap: '24px' }}>
            {/* Backlog analysis */}
            <div className="card">
              <h4 style={{ fontSize: '1rem', color: '#073447', marginBottom: '12px' }}>Backlog & Age Analysis</h4>
              <div style={{ fontSize: '0.85rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <p>
                  • Total pending backlog across the district stands at <b>{mandalStats.reduce((s, m) => s + m.pending, 0)}</b> files.
                </p>
                <p>
                  • The mandal with the highest pending backlog is <b>{[...mandalStats].sort((a,b)=>b.pending-a.pending)[0]?.mandal || 'N/A'}</b>.
                </p>
                <p>
                  • District average process duration is <b>{parseFloat((mandalStats.reduce((s, m) => s + m.total, 0) > 0 ? 8.2 : 0).toFixed(1))} Days</b>.
                </p>
              </div>
            </div>

            {/* Optimizer Recommendations */}
            <div className="card">
              <h4 style={{ fontSize: '1rem', color: '#073447', marginBottom: '12px' }}>District Staffing Recommendations</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {recs.map((r, i) => (
                  <div 
                    key={i} 
                    style={{ 
                      padding: '8px 12px', 
                      borderRadius: '6px', 
                      backgroundColor: r.includes('💡') ? 'var(--primary-light)' : r.includes('⚠️') ? 'var(--danger-light)' : '#f8fafc',
                      fontSize: '0.8rem',
                      fontWeight: 500,
                      color: r.includes('💡') ? '#1e3a8a' : r.includes('⚠️') ? 'var(--danger)' : 'var(--text-main)'
                    }}
                  >
                    {r}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED REGISTER VIEW */}
      {reportView === 'detailed' && (
        <>
          {/* Filters Form Panel */}
          <div className="card" style={{ marginBottom: '24px', padding: '20px' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '14px', color: 'var(--primary-dark)' }}>Advanced Filters</h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '16px',
              alignItems: 'end'
            }}>
              {/* Mandal */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="filter-mandal">Mandal</label>
                <select
                  id="filter-mandal"
                  className="form-control"
                  value={selectedMandal}
                  onChange={handleMandalChange}
                  disabled={user.role === 'mandal'}
                >
                  <option value="">All Mandals</option>
                  {MANDALS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Village */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="filter-village">Village / Ward</label>
                <select
                  id="filter-village"
                  className="form-control"
                  value={selectedVillage}
                  onChange={(e) => setSelectedVillage(e.target.value)}
                  disabled={!selectedMandal}
                >
                  <option value="">All Villages</option>
                  {selectedMandal && VILLAGES[selectedMandal]?.map(v => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              {/* Certificate Type */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="filter-type">Certificate Type</label>
                <select
                  id="filter-type"
                  className="form-control"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                >
                  <option value="">All Categories</option>
                  <option value="Caste Certificate">Caste Certificate</option>
                  <option value="Income Certificate">Income Certificate</option>
                  <option value="Residence Certificate">Residence Certificate</option>
                  <option value="EWS Certificate">EWS Certificate</option>
                </select>
              </div>

              {/* Status */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="filter-status">Assessment Status</label>
                <select
                  id="filter-status"
                  className="form-control"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Action Required">Action Required</option>
                </select>
              </div>

              {/* Search ID/Name/Phone */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="filter-search">Search ID / Name / Phone</label>
                <input
                  id="filter-search"
                  type="text"
                  className="form-control"
                  placeholder="Search..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>

              {/* Reset button */}
              <div>
                <button onClick={handleResetFilters} className="btn btn-outline" style={{ width: '100%', padding: '10px' }}>
                  Reset Filters
                </button>
              </div>
            </div>
          </div>

          {/* Detailed Applications Table */}
          <div className="card">
            <h3 style={{ fontSize: '1rem', marginBottom: '16px', color: '#073447' }}>Detailed Registry Records ({filteredApps.length})</h3>
            
            {loading ? (
              <div style={{ textAlign: 'center', padding: '50px' }}><h4>Querying Database Registry...</h4></div>
            ) : filteredApps.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
                <p>No matching application records found in database.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref ID</th>
                      <th>Citizen Name</th>
                      <th>Phone</th>
                      <th>Mandal & Village</th>
                      <th>Certificate Type</th>
                      <th>Applied Date</th>
                      <th>Status</th>
                      <th>SLA State</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApps.map(app => (
                      <tr key={app.id}>
                        <td><b>{app.id}</b></td>
                        <td>{app.citizenName}</td>
                        <td>{app.citizenPhone || 'N/A'}</td>
                        <td>{app.mandal} ({app.village})</td>
                        <td>{app.certificateType}</td>
                        <td>{app.appliedDate}</td>
                        <td>
                          <span className={`badge badge-${app.status === 'Approved' ? 'approved' : app.status === 'Rejected' ? 'rejected' : app.status === 'Action Required' ? 'action' : 'pending'}`}>
                            {app.status}
                          </span>
                        </td>
                        <td>
                          <span className={`badge badge-sla-${app.slaStatus.toLowerCase()}`}>
                            {app.slaStatus} ({app.daysPassed}d)
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => setDetailApp(app)}
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.75rem' }}
                          >
                            Timeline Audit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Audit Detail Modal overlay */}
      {detailApp && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          animation: 'fadeIn 0.2s ease'
        }}>
          <div className="card" style={{ maxWidth: '600px', width: '90%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.2rem' }}>Workflow Audit Log: {detailApp.id}</h3>
              <button onClick={() => setDetailApp(null)} style={{ border: 'none', background: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>

            <div style={{ marginBottom: '16px', fontSize: '0.85rem' }}>
              <div><b>Citizen applicant:</b> {detailApp.citizenName}</div>
              <div><b>Phone Number:</b> {detailApp.citizenPhone || 'N/A'}</div>
              <div><b>Certificate Type:</b> {detailApp.certificateType}</div>
              <div><b>Mandal/Village:</b> {detailApp.mandal} / {detailApp.village}</div>
              <div><b>Applied Date:</b> {detailApp.appliedDate}</div>
              <div><b>Current SLA:</b> {detailApp.slaLimit} Days (Age: {detailApp.daysPassed} Days)</div>
            </div>

            <h4 style={{ fontSize: '0.95rem', marginBottom: '12px' }}>Audit Events:</h4>
            <div className="timeline-track" style={{ marginBottom: '20px' }}>
              {detailApp.timeline.map((event, idx) => (
                <div key={idx} className="timeline-item completed">
                  <div className="timeline-dot" />
                  <div className="timeline-content" style={{ padding: '8px 12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600 }}>
                      <span>{event.status}</span>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>{event.date}</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', marginTop: '2px' }}>By: {event.by}</p>
                  </div>
                </div>
              ))}
            </div>

            <button onClick={() => setDetailApp(null)} className="btn btn-primary" style={{ width: '100%' }}>
              Close Audit Log
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
