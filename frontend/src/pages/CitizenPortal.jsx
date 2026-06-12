import React, { useState, useEffect } from 'react';

const MANDAL_VILLAGES = {
  'Anandapuram': ['Vemulavalasa', 'Anandapuram Village', 'Kolligunta'],
  'Bheemunipatnam': ['Chippada', 'Nerellavalasa', 'Nagarampalem'],
  'Gajuwaka': ['Kanithi', 'Tunglam', 'Sidharthanagar'],
  'Padmanabham': ['Bakkannapalem', 'Padmanabham Village', 'Revidi'],
  'Pendurthi': ['Kothavalasa', 'Pendurthi Village', 'Mudapaka'],
  'Visakhapatnam Rural': ['Pothinamallayya Palem', 'Madhurawada', 'Rushikonda'],
  'Visakhapatnam Urban': ['Allipuram', 'Gopalapatnam', 'Kancharapalem']
};

export default function CitizenPortal({ user, trackAppId, setTrackAppId, apiBaseUrl }) {
  const [activeTab, setActiveTab] = useState('apply'); // apply or track
  const [trackId, setTrackId] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchedApp, setSearchedApp] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);

  // Apply Form State
  const [formName, setFormName] = useState(user?.role === 'citizen' ? user.name : '');
  const [formPhone, setFormPhone] = useState(user?.role === 'citizen' && user.phone ? user.phone : '');
  const [formMandal, setFormMandal] = useState(user?.role === 'citizen' ? user.mandal : 'Bheemunipatnam');
  const [formVillage, setFormVillage] = useState(user?.role === 'citizen' ? user.village : 'Chippada');
  const [formCertType, setFormCertType] = useState('Caste Certificate');
  const [successInfo, setSuccessInfo] = useState(null);

  // Clarification Upload state
  const [clarificationFile, setClarificationFile] = useState(null);
  const [clarificationRemarks, setClarificationRemarks] = useState('');
  const [clarificationSuccess, setClarificationSuccess] = useState(false);

  useEffect(() => {
    const tempTrackId = sessionStorage.getItem('tempTrackId');
    const finalId = trackAppId || tempTrackId;
    
    if (finalId) {
      setTrackId(finalId);
      setActiveTab('track');
      handleSearch(finalId);
      setTrackAppId('');
      sessionStorage.removeItem('tempTrackId');
    }
  }, [trackAppId]);

  const handleMandalChange = (e) => {
    const mandal = e.target.value;
    setFormMandal(mandal);
    setFormVillage(MANDAL_VILLAGES[mandal][0] || '');
  };

  const handleSearch = (idToSearch) => {
    const queryId = idToSearch || trackId;
    if (!queryId.trim()) {
      setSearchError('Please enter a valid Application ID or 10-digit Phone Number.');
      return;
    }

    setSearchLoading(true);
    setSearchError('');
    setSearchResults([]);
    setSearchedApp(null);
    setClarificationSuccess(false);

    fetch(`${apiBaseUrl}/api/applications?search=${encodeURIComponent(queryId.trim())}`)
      .then(res => res.json())
      .then(data => {
        setSearchLoading(false);
        if (data.length === 0) {
          setSearchError('No applications found matching your query.');
          return;
        }

        // Check if there is an exact ID match
        const exactMatch = data.find(app => app.id.toLowerCase() === queryId.trim().toLowerCase());
        if (exactMatch) {
          setSearchedApp(exactMatch);
        } else {
          // Display list of matching applications (e.g. found via phone number)
          setSearchResults(data);
        }
      })
      .catch(err => {
        setSearchLoading(false);
        setSearchError('Error connecting to tracking registry.');
        console.error(err);
      });
  };

  const handleApplySubmit = (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Please fill out applicant name.');
      return;
    }
    if (!formPhone.trim() || formPhone.trim().length < 10) {
      alert('Please enter a valid 10-digit phone number.');
      return;
    }

    const newAppPayload = {
      citizenName: formName.trim(),
      citizenPhone: formPhone.trim(),
      mandal: formMandal,
      village: formVillage,
      certificateType: formCertType,
      attachments: ['Aadhaar_Card.pdf', 'Local_Verification_Statement.pdf']
    };

    fetch(`${apiBaseUrl}/api/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(newAppPayload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSuccessInfo(data.application);
          setFormName(user?.role === 'citizen' ? user.name : '');
          setFormPhone(user?.role === 'citizen' && user.phone ? user.phone : '');
        }
      })
      .catch(err => console.error("Error submitting application:", err));
  };

  const handleClarificationSubmit = (e) => {
    e.preventDefault();
    if (!clarificationRemarks.trim()) {
      alert('Please add comments explaining the uploaded files.');
      return;
    }

    fetch(`${apiBaseUrl}/api/applications/${searchedApp.id}/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: 'ClarificationSubmitted',
        remarks: `Clarification Submitted by Citizen: ${clarificationRemarks}`,
        officerName: 'Citizen'
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setClarificationSuccess(true);
          setClarificationRemarks('');
          setClarificationFile(null);
          handleSearch(searchedApp.id);
        }
      })
      .catch(err => console.error("Error submitting clarification:", err));
  };

  return (
    <div className="page-container" style={{ maxWidth: '1100px' }}>
      {/* Navigation tabs */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '2px solid #e2e8f0', marginBottom: '24px', paddingBottom: '2px' }}>
        <button
          onClick={() => { setActiveTab('apply'); setSuccessInfo(null); }}
          style={{
            padding: '12px 20px',
            border: 'none',
            background: 'none',
            fontSize: '1rem',
            fontWeight: 600,
            color: activeTab === 'apply' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'apply' ? '3px solid var(--primary)' : '3px solid transparent',
            cursor: 'pointer',
            transition: 'var(--transition)'
          }}
        >
          ✍️ File New Application
        </button>
        <button
          onClick={() => { setActiveTab('track'); setSearchError(''); setSearchResults([]); setSearchedApp(null); }}
          style={{
            padding: '12px 20px',
            border: 'none',
            background: 'none',
            fontSize: '1rem',
            fontWeight: 600,
            color: activeTab === 'track' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'track' ? '3px solid var(--primary)' : '3px solid transparent',
            cursor: 'pointer',
            transition: 'var(--transition)'
          }}
        >
          🔍 Track Application Status
        </button>
      </div>

      {/* Tab Content: Apply */}
      {activeTab === 'apply' && (
        <div className="card" style={{ maxWidth: '700px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '1.4rem', color: '#073447', marginBottom: '8px' }}>
            Application Submission Portal
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
            Please select the target certificate type, complete the details, and submit.
          </p>

          {successInfo ? (
            <div style={{
              backgroundColor: 'var(--success-light)',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              animation: 'fadeIn 0.3s ease'
            }}>
              <span style={{ fontSize: '3rem' }}>🎉</span>
              <h3 style={{ color: 'var(--success)', marginTop: '8px' }}>Submission Successful!</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginTop: '6px' }}>
                Your request has been successfully filed with the Visakhapatnam e-Governance engine.
              </p>
              <div style={{
                backgroundColor: '#ffffff',
                padding: '16px',
                borderRadius: '8px',
                border: '1px dashed rgba(16, 185, 129, 0.4)',
                margin: '18px 0',
                display: 'inline-block'
              }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block' }}>TRACKING REFERENCE ID</span>
                <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary-dark)', letterSpacing: '0.05em' }}>
                  {successInfo.id}
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Keep this code to track the live assessment process. First checkpoint is Village Secretary audit.
              </p>
              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '12px' }}>
                <button
                  onClick={() => {
                    setTrackId(successInfo.id);
                    setActiveTab('track');
                    handleSearch(successInfo.id);
                  }}
                  className="btn btn-primary"
                >
                  Track Status
                </button>
                <button onClick={() => setSuccessInfo(null)} className="btn btn-secondary">
                  Apply for Another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleApplySubmit}>
              <div className="form-group">
                <label htmlFor="cert-type-select">Requested Certificate Category</label>
                <select
                  id="cert-type-select"
                  className="form-control"
                  value={formCertType}
                  onChange={(e) => setFormCertType(e.target.value)}
                >
                  <option value="Caste Certificate">Caste Certificate (SLA: 15 Days)</option>
                  <option value="Income Certificate">Income Certificate (SLA: 7 Days)</option>
                  <option value="Residence Certificate">Residence Certificate (SLA: 10 Days)</option>
                  <option value="EWS Certificate">EWS Certificate (SLA: 30 Days)</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="applicant-fullname">Applicant Full Name (As in Aadhaar)</label>
                <input
                  id="applicant-fullname"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Ramesh Kumar"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="applicant-phone">10-Digit Mobile Number (For Status Tracking)</label>
                <input
                  id="applicant-phone"
                  type="tel"
                  pattern="[0-9]{10}"
                  className="form-control"
                  placeholder="e.g. 9876543210"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label htmlFor="mandal-select">Select Mandal Revenue Office</label>
                  <select
                    id="mandal-select"
                    className="form-control"
                    value={formMandal}
                    onChange={handleMandalChange}
                  >
                    {Object.keys(MANDAL_VILLAGES).map(mandal => (
                      <option key={mandal} value={mandal}>{mandal}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="village-select">Select Village / Ward</label>
                  <select
                    id="village-select"
                    className="form-control"
                    value={formVillage}
                    onChange={(e) => setFormVillage(e.target.value)}
                  >
                    {MANDAL_VILLAGES[formMandal]?.map(village => (
                      <option key={village} value={village}>{village}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label htmlFor="doc-upload-mock">Supporting Documents Upload (Aadhaar & Income Proof)</label>
                <div style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '8px',
                  padding: '20px',
                  textAlign: 'center',
                  backgroundColor: '#f8fafc',
                  cursor: 'pointer'
                }}>
                  <span style={{ fontSize: '1.5rem' }}>📤</span>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Drag & drop files or click to upload (PDF, PNG under 2MB).
                  </p>
                  <div style={{ fontSize: '0.75rem', marginTop: '6px', color: 'var(--primary)', fontWeight: 600 }}>
                    Aadhaar_Card.pdf, Land_Record.pdf (Simulated files attached)
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Submit Application to Revenue Registry
              </button>
            </form>
          )}
        </div>
      )}

      {/* Tab Content: Track */}
      {activeTab === 'track' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Tracking Search Input */}
          <div className="card" style={{ maxWidth: '600px', margin: '0 auto', width: '100%' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '10px' }}>Enter Reference ID or Registered Mobile Number</h3>
            <form onSubmit={(e) => { e.preventDefault(); handleSearch(); }} style={{ display: 'flex', gap: '10px' }}>
              <input
                id="search-track-input"
                type="text"
                className="form-control"
                placeholder="e.g. AP-VSP-2026-0002 or 9876543210"
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-primary" disabled={searchLoading}>
                {searchLoading ? 'Searching...' : 'Track'}
              </button>
            </form>
            {searchError && (
              <div style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '8px', fontWeight: 500 }}>
                {searchError}
              </div>
            )}
          </div>

          {/* Multiple Results List (Phone Search) */}
          {searchResults.length > 0 && !searchedApp && (
            <div className="card" style={{ maxWidth: '700px', margin: '0 auto', width: '100%' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '16px' }}>Applications Found ({searchResults.length})</h3>
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ref ID</th>
                      <th>Certificate Type</th>
                      <th>Mandal</th>
                      <th>Applied Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.map(app => (
                      <tr key={app.id}>
                        <td><b>{app.id}</b></td>
                        <td>{app.certificateType}</td>
                        <td>{app.mandal}</td>
                        <td>{app.appliedDate}</td>
                        <td>
                          <span className={`badge badge-${app.status === 'Approved' ? 'approved' : app.status === 'Rejected' ? 'rejected' : app.status === 'Action Required' ? 'action' : 'pending'}`}>
                            {app.status}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => setSearchedApp(app)}
                            className="btn btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                          >
                            Track Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Search Result Details display */}
          {searchedApp && (
            <div className="grid-3" style={{ gridTemplateColumns: '1.8fr 1.2fr', alignItems: 'start', gap: '24px' }}>
              {/* Left card: Details & Timeline */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '20px' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>REFERENCE NUMBER</span>
                    <h3 style={{ fontSize: '1.3rem', color: '#073447' }}>{searchedApp.id}</h3>
                  </div>
                  <span className={`badge badge-${searchedApp.status === 'Approved' ? 'approved' : searchedApp.status === 'Rejected' ? 'rejected' : searchedApp.status === 'Action Required' ? 'action' : 'pending'}`}>
                    {searchedApp.status}
                  </span>
                </div>

                <div className="grid-2" style={{ marginBottom: '20px', gap: '16px' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Applicant Name</span>
                    <span style={{ fontWeight: 600 }}>{searchedApp.citizenName}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Mobile Number</span>
                    <span style={{ fontWeight: 600 }}>{searchedApp.citizenPhone || 'N/A'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Certificate Requested</span>
                    <span style={{ fontWeight: 600 }}>{searchedApp.certificateType}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Mandal & Village</span>
                    <span style={{ fontWeight: 600 }}>{searchedApp.mandal} ({searchedApp.village})</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Applied Date</span>
                    <span style={{ fontWeight: 600 }}>{searchedApp.appliedDate}</span>
                  </div>
                </div>

                <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
                  <h4 style={{ fontSize: '0.85rem', color: 'var(--primary-dark)', marginBottom: '4px' }}>Latest Remarks:</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{searchedApp.remarks}</p>
                </div>

                {/* Timeline */}
                <h4 style={{ fontSize: '1rem', color: '#073447', marginBottom: '16px' }}>Workflow Status Timeline</h4>
                <div className="timeline-track">
                  {searchedApp.timeline.map((event, idx) => (
                    <div key={idx} className="timeline-item completed">
                      <div className="timeline-dot" />
                      <div className="timeline-content">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <h5 style={{ color: 'var(--primary-dark)' }}>{event.status}</h5>
                          <span>{event.date}</span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Processed by: {event.by}</p>
                      </div>
                    </div>
                  ))}

                  {searchedApp.timeline.length < 3 && searchedApp.status !== 'Rejected' && (
                    <>
                      {searchedApp.timeline.length === 1 && (
                        <div className="timeline-item">
                          <div className="timeline-dot" />
                          <div className="timeline-content" style={{ opacity: 0.6 }}>
                            <h5>Field Verification (VRO)</h5>
                            <p style={{ fontSize: '0.75rem' }}>Local verification by Village Revenue Officer</p>
                          </div>
                        </div>
                      )}
                      <div className="timeline-item">
                        <div className="timeline-dot" />
                        <div className="timeline-content" style={{ opacity: 0.6 }}>
                          <h5>Mandal Tahsildar Review</h5>
                          <p style={{ fontSize: '0.75rem' }}>Final approval and digital signature</p>
                        </div>
                      </div>
                      <div className="timeline-item">
                        <div className="timeline-dot" />
                        <div className="timeline-content" style={{ opacity: 0.6 }}>
                          <h5>Certificate Issuance</h5>
                          <p style={{ fontSize: '0.75rem' }}>Digital certificate download available</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Right column: SLA Timer & Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {/* SLA Meter Card */}
                <div className="card">
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '12px' }}>Citizen Charter Monitor</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span>SLA Time Limit:</span>
                      <span style={{ fontWeight: 600 }}>{searchedApp.slaLimit} Days</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span>Process Age:</span>
                      <span style={{ fontWeight: 600 }}>{searchedApp.daysPassed} Days</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span>SLA Status:</span>
                      <span className={`badge badge-sla-${searchedApp.slaStatus.toLowerCase()}`}>
                        {searchedApp.slaStatus}
                      </span>
                    </div>
                  </div>
                  
                  {/* Estimated processing speed message */}
                  {searchedApp.status === 'Pending' && (
                    <div style={{
                      backgroundColor: searchedApp.slaStatus === 'Breached' ? '#fef2f2' : '#eff6ff',
                      padding: '12px',
                      borderRadius: '8px',
                      fontSize: '0.75rem',
                      color: searchedApp.slaStatus === 'Breached' ? 'var(--danger)' : '#2563eb',
                      marginTop: '12px',
                      textAlign: 'center',
                      fontWeight: 500,
                      border: `1px solid ${searchedApp.slaStatus === 'Breached' ? 'rgba(239,68,68,0.2)' : 'rgba(37,99,235,0.1)'}`
                    }}>
                      {searchedApp.slaStatus === 'Breached' ? (
                        <span>🚨 SLA Limit Exceeded. Your file has been escalated for priority dispatch.</span>
                      ) : (
                        <span>🕒 Estimated completion: within {searchedApp.daysRemaining} days (based on {searchedApp.mandal} Mandal average speeds).</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Clarification Requirement Action Card */}
                {searchedApp.status === 'Action Required' && (
                  <div className="card" style={{ border: '2px solid var(--info)', backgroundColor: '#eff6ff' }}>
                    <h3 style={{ fontSize: '1.1rem', color: 'var(--info)', marginBottom: '8px' }}>Action Required</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                      The verification officer has requested additional documents. Please upload the requested file below to resume assessment.
                    </p>

                    {clarificationSuccess ? (
                      <div style={{ color: 'var(--success)', fontSize: '0.85rem', fontWeight: 600, textAlign: 'center', padding: '10px 0' }}>
                        ✓ Clarification submitted successfully! Status updated back to pending.
                      </div>
                    ) : (
                      <form onSubmit={handleClarificationSubmit}>
                        <div className="form-group" style={{ marginBottom: '12px' }}>
                           <label htmlFor="clarification-docs">Attach Documents</label>
                           <input
                             id="clarification-docs"
                             type="file"
                             className="form-control"
                             onChange={(e) => setClarificationFile(e.target.files[0])}
                             style={{ fontSize: '0.8rem' }}
                           />
                        </div>
                        <div className="form-group" style={{ marginBottom: '16px' }}>
                           <label htmlFor="clarification-comments">Response Explanation</label>
                           <textarea
                             id="clarification-comments"
                             className="form-control"
                             rows="2"
                             placeholder="Describe the attached documents..."
                             value={clarificationRemarks}
                             onChange={(e) => setClarificationRemarks(e.target.value)}
                             required
                           />
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ width: '100%', backgroundColor: 'var(--info)', border: 'none' }}>
                           Submit Documents
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
