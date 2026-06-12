const fs = require('fs');
const path = require('path');

const MANDALS = [
  'Anandapuram', 'Bheemunipatnam', 'Gajuwaka', 
  'Padmanabham', 'Pendurthi', 'Visakhapatnam Rural', 'Visakhapatnam Urban'
];

const VILLAGES = {
  'Anandapuram': ['Vemulavalasa', 'Anandapuram Village', 'Kolligunta'],
  'Bheemunipatnam': ['Chippada', 'Nerellavalasa', 'Nagarampalem'],
  'Gajuwaka': ['Kanithi', 'Tunglam', 'Sidharthanagar'],
  'Padmanabham': ['Bakkannapalem', 'Padmanabham Village', 'Revidi'],
  'Pendurthi': ['Kothavalasa', 'Pendurthi Village', 'Mudapaka'],
  'Visakhapatnam Rural': ['Pothinamallayya Palem', 'Madhurawada', 'Rushikonda'],
  'Visakhapatnam Urban': ['Allipuram', 'Gopalapatnam', 'Kancharapalem']
};

const NAMES = [
  'Rahul Sharma', 'Priya Patel', 'Arjun Verma', 'Meera Nair', 'Amit Mishra',
  'Sunitha Rao', 'Karan Johar', 'Divya Teja', 'Suresh Kumar', 'Kavitha Devi',
  'Gopal Krishna', 'Anitha Reddy', 'Ravi Shankar', 'Jyothi Naidu', 'Vikram Singh',
  'Ramesh Kumar', 'Lakshmi Devi', 'Satish Verma', 'K. Rajesh Reddy', 'Priya Sen',
  'V. Prasad Rao', 'Srinivas Naidu', 'CH. Lakshmi', 'G. Apparao', 'S. Durga Prasad',
  'M. Vasundhara', 'J. Rama Rao', 'T. Gowri', 'B. Srinivasa Rao', 'Y. Sunitha'
];

const CERT_TYPES = ['Caste Certificate', 'Income Certificate', 'Residence Certificate', 'EWS Certificate'];

function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generatePhone() {
  const prefix = getRandomElement(['9876', '9440', '8123', '7702', '9989', '9000', '8885']);
  const suffix = String(getRandomInt(100000, 999999));
  return prefix + suffix;
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

function generateData() {
  const start = new Date('2025-06-01');
  const end = new Date('2026-06-12');
  const applications = [];
  let appIdCounter = 1;

  // Let's iterate month by month and generate applications
  let currentMonthDate = new Date(start);
  while (currentMonthDate <= end) {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth(); // 0-11
    
    // Determine number of applications based on seasonal spikes
    // March-May (exam season) and July-Sept (job season) are spikes
    let baseApps = 40;
    if (month >= 2 && month <= 4) { // March (2), April (3), May (4) -> Exams spike
      baseApps = getRandomInt(80, 110);
    } else if (month >= 6 && month <= 8) { // July (6), August (7), September (8) -> Job drives spike
      baseApps = getRandomInt(75, 95);
    } else {
      baseApps = getRandomInt(25, 45);
    }

    // Generate applications for this month
    for (let i = 0; i < baseApps; i++) {
      const day = getRandomInt(1, 28);
      const appliedDateObj = new Date(year, month, day);
      if (appliedDateObj > end) continue;

      const appliedDateStr = formatDate(appliedDateObj);
      const mandal = getRandomElement(MANDALS);
      const village = getRandomElement(VILLAGES[mandal]);
      const citizenName = getRandomElement(NAMES);
      const citizenPhone = generatePhone();
      const certificateType = getRandomElement(CERT_TYPES);

      // Determine status
      // Older applications should be Approved or Rejected.
      // Applications within last 20 days can be Pending or Action Required.
      const daysDiff = Math.ceil((end - appliedDateObj) / (1000 * 60 * 60 * 24));
      
      let status = 'Approved';
      let actionDateStr = null;
      let remarks = '';
      let timeline = [];

      if (daysDiff <= 20) {
        const rand = Math.random();
        if (rand < 0.4) {
          status = 'Pending';
          remarks = 'Pending VRO document verification.';
        } else if (rand < 0.55) {
          status = 'Action Required';
          remarks = 'Officer requested clear SSC certificate showing father\'s name.';
        } else if (rand < 0.9) {
          status = 'Approved';
          const processDays = getRandomInt(3, 12);
          const actionDateObj = new Date(appliedDateObj);
          actionDateObj.setDate(actionDateObj.getDate() + processDays);
          actionDateStr = formatDate(actionDateObj);
          remarks = 'Verified with registry. Issued.';
        } else {
          status = 'Rejected';
          const processDays = getRandomInt(3, 10);
          const actionDateObj = new Date(appliedDateObj);
          actionDateObj.setDate(actionDateObj.getDate() + processDays);
          actionDateStr = formatDate(actionDateObj);
          remarks = 'Income/property limits exceeded for selected category.';
        }
      } else {
        // Older applications: 85% approved, 15% rejected
        const isApproved = Math.random() < 0.85;
        status = isApproved ? 'Approved' : 'Rejected';
        const processDays = getRandomInt(3, 14);
        const actionDateObj = new Date(appliedDateObj);
        actionDateObj.setDate(actionDateObj.getDate() + processDays);
        actionDateStr = formatDate(actionDateObj);
        remarks = isApproved ? 'Documents verified. Approved and certificate generated.' : 'Verification failed: residency constraints not met.';
      }

      // Timeline builder
      timeline.push({
        status: 'Submitted',
        date: appliedDateStr,
        by: citizenName
      });

      if (status === 'Approved' || status === 'Rejected') {
        const midDateObj = new Date(appliedDateObj);
        midDateObj.setDate(midDateObj.getDate() + Math.ceil(getRandomInt(1, 4)));
        timeline.push({
          status: 'Verified by Village Secretary',
          date: formatDate(midDateObj),
          by: 'Village Revenue Officer (VRO)'
        });
        timeline.push({
          status: status,
          date: actionDateStr,
          by: 'Mandal Tahsildar'
        });
      } else if (status === 'Action Required') {
        const midDateObj = new Date(appliedDateObj);
        midDateObj.setDate(midDateObj.getDate() + Math.ceil(getRandomInt(1, 3)));
        timeline.push({
          status: 'Clarification Requested',
          date: formatDate(midDateObj),
          by: 'Village Revenue Officer (VRO)'
        });
      } else {
        // Pending: might have VRO verification or just submission
        if (Math.random() < 0.5) {
          const midDateObj = new Date(appliedDateObj);
          midDateObj.setDate(midDateObj.getDate() + Math.ceil(getRandomInt(1, 3)));
          timeline.push({
            status: 'Verified by Village Secretary',
            date: formatDate(midDateObj),
            by: 'Village Revenue Officer (VRO)'
          });
        }
      }

      const generatedId = `AP-VSP-2026-${String(appIdCounter).padStart(4, '0')}`;
      appIdCounter++;

      applications.push({
        id: generatedId,
        citizenName,
        citizenPhone,
        mandal,
        village,
        certificateType,
        status,
        appliedDate: appliedDateStr,
        actionDate: actionDateStr,
        remarks,
        attachments: ['Aadhaar_Card.pdf', 'Income_Proof.pdf'],
        timeline
      });
    }

    // Move to next month
    currentMonthDate.setMonth(currentMonthDate.getMonth() + 1);
  }

  const outputPath = path.join(__dirname, 'applications_large.json');
  fs.writeFileSync(outputPath, JSON.stringify(applications, null, 2), 'utf8');
  console.log(`Generated ${applications.length} historical applications successfully in ${outputPath}`);
}

generateData();
