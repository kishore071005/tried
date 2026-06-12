const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const db = require('./db');
const { forecastDemand } = require('./utils/forecast');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const SETTINGS_FILE = path.join(__dirname, 'data', 'settings.json');

const readJSON = (filePath) => {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
    return [];
  }
};

const writeJSON = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error(`Error writing to ${filePath}:`, error);
    return false;
  }
};

// Target simulation date
const CURRENT_DATE = new Date('2026-06-12');

// Helper to calculate SLA Status
const calculateSLAInfo = (appItem, slaSettings) => {
  const limit = slaSettings[appItem.certificateType] || 15;
  const applied = new Date(appItem.appliedDate);
  const end = appItem.actionDate ? new Date(appItem.actionDate) : CURRENT_DATE;
  
  const diffTime = Math.abs(end - applied);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  let slaStatus = 'Normal';
  if (appItem.status === 'Pending' || appItem.status === 'Action Required') {
    if (diffDays > limit) {
      slaStatus = 'Breached';
    } else if (diffDays >= limit - 3) {
      slaStatus = 'Alert';
    }
  } else {
    if (diffDays > limit) {
      slaStatus = 'Breached';
    }
  }

  return {
    daysPassed: diffDays,
    slaLimit: limit,
    slaStatus: slaStatus,
    daysRemaining: Math.max(0, limit - diffDays)
  };
};

// 1. Auth Endpoint
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.username === username && u.password === password);

  if (user) {
    const { password, ...userMeta } = user;
    res.json({ success: true, user: userMeta });
  } else {
    res.status(401).json({ success: false, message: 'Invalid username or password' });
  }
});

// 2. Settings Endpoints
app.get('/api/settings', (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  res.json(settings);
});

app.put('/api/settings', (req, res) => {
  const newSettings = req.body;
  const success = writeJSON(SETTINGS_FILE, newSettings);
  if (success) {
    res.json({ success: true, settings: newSettings });
  } else {
    res.status(500).json({ success: false, message: 'Failed to save settings' });
  }
});

// 3. Mandal Staff Endpoints
app.get('/api/mandal-staff', async (req, res) => {
  const staff = await db.getStaff();
  res.json(staff);
});

app.put('/api/mandal-staff', async (req, res) => {
  const { mandal, staffCount } = req.body;
  if (!mandal || staffCount === undefined) {
    return res.status(400).json({ success: false, message: 'Mandal name and staff count required.' });
  }
  const success = await db.updateStaff(mandal, parseInt(staffCount));
  if (success) {
    res.json({ success: true, message: 'Staff count updated.' });
  } else {
    res.status(500).json({ success: false, message: 'Failed to update staff.' });
  }
});

// 4. Applications Endpoints
app.get('/api/applications', async (req, res) => {
  const applications = await db.getApplications();
  const settings = readJSON(SETTINGS_FILE);
  
  const { mandal, village, status, certificateType, citizenName, search } = req.query;
  
  let filtered = applications.map(appItem => {
    const slaInfo = calculateSLAInfo(appItem, settings);
    return { ...appItem, ...slaInfo };
  });

  if (mandal) {
    filtered = filtered.filter(appItem => appItem.mandal.toLowerCase() === mandal.toLowerCase());
  }
  if (village) {
    filtered = filtered.filter(appItem => appItem.village.toLowerCase() === village.toLowerCase());
  }
  if (status) {
    filtered = filtered.filter(appItem => appItem.status.toLowerCase() === status.toLowerCase());
  }
  if (certificateType) {
    filtered = filtered.filter(appItem => appItem.certificateType.toLowerCase() === certificateType.toLowerCase());
  }
  if (citizenName) {
    filtered = filtered.filter(appItem => appItem.citizenName.toLowerCase().includes(citizenName.toLowerCase()));
  }
  if (search) {
    const query = search.toLowerCase();
    filtered = filtered.filter(appItem => 
      appItem.id.toLowerCase().includes(query) ||
      appItem.citizenName.toLowerCase().includes(query) ||
      (appItem.citizenPhone && appItem.citizenPhone.includes(query)) ||
      appItem.mandal.toLowerCase().includes(query) ||
      appItem.village.toLowerCase().includes(query)
    );
  }

  filtered.sort((a, b) => new Date(b.appliedDate) - new Date(a.appliedDate));
  res.json(filtered);
});

// Submit Application
app.post('/api/applications', async (req, res) => {
  const applications = await db.getApplications();
  const newApp = req.body;
  
  // Generate tracking ID
  const lastId = applications.length > 0 ? applications[applications.length - 1].id : 'AP-VSP-2026-0000';
  const lastNum = parseInt(lastId.split('-').pop()) || 0;
  const nextNum = String(lastNum + 1).padStart(4, '0');
  const generatedId = `AP-VSP-2026-${nextNum}`;

  const fullApp = {
    id: generatedId,
    citizenName: newApp.citizenName,
    citizenPhone: newApp.citizenPhone || "9876543210",
    mandal: newApp.mandal,
    village: newApp.village,
    certificateType: newApp.certificateType,
    status: 'Pending',
    appliedDate: CURRENT_DATE.toISOString().split('T')[0],
    remarks: 'Application submitted online and queued for VRO verification.',
    attachments: newApp.attachments || ['Aadhaar_Card.pdf'],
    timeline: [
      {
        status: 'Submitted',
        date: CURRENT_DATE.toISOString().split('T')[0],
        by: newApp.citizenName
      }
    ]
  };

  const success = await db.addApplication(fullApp);

  if (success) {
    res.status(201).json({ success: true, application: fullApp });
  } else {
    res.status(500).json({ success: false, message: 'Failed to submit application' });
  }
});

// Perform Action
app.post('/api/applications/:id/action', async (req, res) => {
  const { id } = req.params;
  const { action, remarks, officerName } = req.body;
  
  const applications = await db.getApplications();
  const appIndex = applications.findIndex(a => a.id === id);

  if (appIndex === -1) {
    return res.status(404).json({ success: false, message: 'Application not found' });
  }

  const application = applications[appIndex];
  let targetStatus = application.status;
  let timelineStatus = '';
  let actionDate = application.actionDate || null;
  
  if (action === 'Approve') {
    targetStatus = 'Approved';
    timelineStatus = 'Approved';
    actionDate = CURRENT_DATE.toISOString().split('T')[0];
  } else if (action === 'Reject') {
    targetStatus = 'Rejected';
    timelineStatus = 'Rejected';
    actionDate = CURRENT_DATE.toISOString().split('T')[0];
  } else if (action === 'Clarification') {
    targetStatus = 'Action Required';
    timelineStatus = 'Clarification Requested';
  } else if (action === 'ClarificationSubmitted') {
    targetStatus = 'Pending';
    timelineStatus = 'Clarification Submitted';
  }

  const updatedTimeline = [...application.timeline];
  updatedTimeline.push({
    status: timelineStatus,
    date: CURRENT_DATE.toISOString().split('T')[0],
    by: officerName || 'System'
  });

  const success = await db.updateApplicationAction(id, {
    status: targetStatus,
    actionDate,
    remarks,
    timeline: updatedTimeline
  });

  if (success) {
    res.json({ success: true, application: { ...application, status: targetStatus, actionDate, remarks, timeline: updatedTimeline } });
  } else {
    res.status(500).json({ success: false, message: 'Failed to update application status' });
  }
});

// 5. Dashboard Metrics & Analytics
app.get('/api/dashboard/metrics', async (req, res) => {
  const { role, mandal, citizenName, certificateType } = req.query;
  const applications = await db.getApplications();
  const settings = readJSON(SETTINGS_FILE);
  const staff = await db.getStaff();

  let filtered = applications.map(appItem => {
    const slaInfo = calculateSLAInfo(appItem, settings);
    return { ...appItem, ...slaInfo };
  });

  if (role === 'citizen' && citizenName) {
    filtered = filtered.filter(appItem => appItem.citizenName.toLowerCase() === citizenName.toLowerCase());
  } else if (role === 'mandal' && mandal) {
    filtered = filtered.filter(appItem => appItem.mandal.toLowerCase() === mandal.toLowerCase());
  }

  if (certificateType) {
    filtered = filtered.filter(appItem => appItem.certificateType === certificateType);
  }

  // General counts
  const total = filtered.length;
  const approved = filtered.filter(appItem => appItem.status === 'Approved').length;
  const pending = filtered.filter(appItem => appItem.status === 'Pending' || appItem.status === 'Action Required').length;
  const rejected = filtered.filter(appItem => appItem.status === 'Rejected').length;
  const breached = filtered.filter(appItem => appItem.slaStatus === 'Breached' && (appItem.status === 'Pending' || appItem.status === 'Action Required')).length;
  const alerts = filtered.filter(appItem => appItem.slaStatus === 'Alert' && (appItem.status === 'Pending' || appItem.status === 'Action Required')).length;

  // Calculate average processing times (for approved/rejected certificates in days)
  const completedApps = filtered.filter(appItem => (appItem.status === 'Approved' || appItem.status === 'Rejected') && appItem.actionDate);
  let averageProcessingTime = 0;
  if (completedApps.length > 0) {
    const totalDays = completedApps.reduce((sum, appItem) => {
      const diff = new Date(appItem.actionDate) - new Date(appItem.appliedDate);
      return sum + Math.ceil(diff / (1000 * 60 * 60 * 24));
    }, 0);
    averageProcessingTime = parseFloat((totalDays / completedApps.length).toFixed(1));
  } else {
    averageProcessingTime = 8.5; // default benchmark
  }

  // Calculate Mandal performance details
  const mandalsList = [
    'Anandapuram', 'Bheemunipatnam', 'Gajuwaka', 
    'Padmanabham', 'Pendurthi', 'Visakhapatnam Rural', 'Visakhapatnam Urban'
  ];

  const mandalPerformance = mandalsList.map(m => {
    const mandalApps = filtered.filter(appItem => appItem.mandal.toLowerCase() === m.toLowerCase());
    const mTotal = mandalApps.length;
    const mApproved = mandalApps.filter(appItem => appItem.status === 'Approved').length;
    const mPending = mandalApps.filter(appItem => appItem.status === 'Pending' || appItem.status === 'Action Required').length;
    const mRejected = mandalApps.filter(appItem => appItem.status === 'Rejected').length;
    const mBreached = mandalApps.filter(appItem => appItem.slaStatus === 'Breached' && (appItem.status === 'Pending' || appItem.status === 'Action Required')).length;
    
    // Workload calculation
    const mStaff = staff[m] || 5;
    const workload = parseFloat((mPending / mStaff).toFixed(2));

    // Average processing time per mandal
    const mCompleted = mandalApps.filter(appItem => (appItem.status === 'Approved' || appItem.status === 'Rejected') && appItem.actionDate);
    const mAvgTime = mCompleted.length > 0
      ? parseFloat((mCompleted.reduce((s, a) => s + Math.ceil((new Date(a.actionDate) - new Date(a.appliedDate)) / (1000 * 60 * 60 * 24)), 0) / mCompleted.length).toFixed(1))
      : 7.0;

    return {
      mandal: m,
      total: mTotal,
      approved: mApproved,
      pending: mPending,
      rejected: mRejected,
      breached: mBreached,
      staffCount: mStaff,
      workload,
      avgProcessingTime: mAvgTime,
      efficiency: mTotal > 0 ? Math.round(((mApproved + mRejected) / mTotal) * 100) : 100
    };
  });

  // Certificate Type distribution
  const certificateTypesList = ['Caste Certificate', 'Income Certificate', 'Residence Certificate', 'EWS Certificate'];
  const typeDistribution = certificateTypesList.map(type => {
    const typeApps = filtered.filter(appItem => appItem.certificateType === type);
    return {
      type,
      total: typeApps.length,
      approved: typeApps.filter(appItem => appItem.status === 'Approved').length,
      pending: typeApps.filter(appItem => appItem.status === 'Pending' || appItem.status === 'Action Required').length,
      rejected: typeApps.filter(appItem => appItem.status === 'Rejected').length
    };
  });

  // Timeline Trends (last 5 applications list)
  const recentApplications = [...filtered]
    .sort((a, b) => new Date(b.appliedDate) - new Date(a.appliedDate))
    .slice(0, 5)
    .map(a => ({
      id: a.id,
      citizenName: a.citizenName,
      certificateType: a.certificateType,
      status: a.status,
      appliedDate: a.appliedDate
    }));

  res.json({
    cards: {
      total,
      approved,
      pending,
      rejected,
      breached,
      alerts,
      avgProcessingTime: averageProcessingTime
    },
    mandalPerformance,
    typeDistribution,
    recentApplications
  });
});

// 6. Demand Forecast Endpoint
app.get('/api/forecast', async (req, res) => {
  const applications = await db.getApplications();
  
  // Aggregate historical applications by Year-Month
  const monthlyCounts = {};
  
  applications.forEach(appItem => {
    const d = new Date(appItem.appliedDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyCounts[key] = (monthlyCounts[key] || 0) + 1;
  });

  // Convert to sorted array
  const historicalData = Object.entries(monthlyCounts).map(([key, count]) => {
    const [year, month] = key.split('-').map(Number);
    return { year, month: month - 1, count }; // month is 0-indexed for forecast engine
  }).sort((a, b) => (a.year * 12 + a.month) - (b.year * 12 + b.month));

  // Call forecast engine
  const forecast = forecastDemand(historicalData, 3);
  
  // Format response for charts
  const historyFormatted = historicalData.map(item => ({
    label: `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][item.month]} ${String(item.year).substring(2)}`,
    count: item.count,
    isForecast: false
  }));

  const forecastFormatted = forecast.map(item => ({
    label: `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][item.month]} ${String(item.year).substring(2)}`,
    count: item.count,
    isForecast: true
  }));

  res.json({
    history: historyFormatted,
    forecast: forecastFormatted
  });
});

// 7. SLA Alerts Endpoint
app.get('/api/alerts', async (req, res) => {
  const { mandal } = req.query;
  const applications = await db.getApplications();
  const settings = readJSON(SETTINGS_FILE);

  let filtered = applications.map(appItem => {
    const slaInfo = calculateSLAInfo(appItem, settings);
    return { ...appItem, ...slaInfo };
  });

  if (mandal) {
    filtered = filtered.filter(appItem => appItem.mandal.toLowerCase() === mandal.toLowerCase());
  }

  // Active SLA Alerts (Warning/Breached)
  const slaAlerts = filtered.filter(appItem => (appItem.slaStatus === 'Breached' || appItem.slaStatus === 'Alert') && (appItem.status === 'Pending' || appItem.status === 'Action Required'));

  // Calculate Threshold Alerts (e.g., Backlog Growth & Volume Spike)
  // Let's compare backlog (pending count) from last week to this week
  const ONE_WEEK_AGO = new Date(CURRENT_DATE);
  ONE_WEEK_AGO.setDate(ONE_WEEK_AGO.getDate() - 7);

  const thresholdAlerts = [];

  const mandalsToCheck = mandal ? [mandal] : [
    'Anandapuram', 'Bheemunipatnam', 'Gajuwaka', 
    'Padmanabham', 'Pendurthi', 'Visakhapatnam Rural', 'Visakhapatnam Urban'
  ];

  mandalsToCheck.forEach(m => {
    const mandalApps = applications.filter(a => a.mandal.toLowerCase() === m.toLowerCase());
    
    // Backlog today
    const backlogToday = mandalApps.filter(a => a.status === 'Pending' || a.status === 'Action Required').length;

    // Backlog 7 days ago:
    // Applied before ONE_WEEK_AGO and (pending today OR actioned after ONE_WEEK_AGO)
    const backlogLastWeek = mandalApps.filter(a => {
      const applied = new Date(a.appliedDate);
      if (applied > ONE_WEEK_AGO) return false;
      
      const isPending = a.status === 'Pending' || a.status === 'Action Required';
      const actionedLater = a.actionDate && new Date(a.actionDate) > ONE_WEEK_AGO;
      return isPending || actionedLater;
    }).length;

    const difference = backlogToday - backlogLastWeek;
    const pctIncrease = backlogLastWeek > 0 ? (difference / backlogLastWeek) * 100 : 0;

    if (backlogToday > 150) {
      thresholdAlerts.push({
        id: `ALERT-VOL-${m.toUpperCase().substring(0, 4)}`,
        type: 'Volume Spike',
        mandal: m,
        message: `⚠️ ${m} has a critical pending backlog of ${backlogToday} applications.`,
        severity: 'Critical'
      });
    }

    if (pctIncrease >= 20 && difference > 5) {
      thresholdAlerts.push({
        id: `ALERT-GRO-${m.toUpperCase().substring(0, 4)}`,
        type: 'Backlog Growth',
        mandal: m,
        message: `📈 ${m} backlog increased by ${Math.round(pctIncrease)}% this week (from ${backlogLastWeek} to ${backlogToday}).`,
        severity: 'Warning'
      });
    }
  });

  res.json([...slaAlerts, ...thresholdAlerts]);
});

// Serve static assets from frontend build
const distPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(distPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexHTML = path.join(distPath, 'index.html');
  if (fs.existsSync(indexHTML)) {
    res.sendFile(indexHTML);
  } else {
    res.status(404).send('Not Found');
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`Smart Certificate API Server is running on port ${PORT}`);
});
