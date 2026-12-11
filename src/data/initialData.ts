import {
  BankComplianceEntry,
  ComplaintRecord,
  FraudNetworkCluster,
} from '../types/cybershield';

export const INITIAL_COMPLAINTS: ComplaintRecord[] = [
  {
    id: 'CS-2026-00142',
    victimName: 'Aarav Naik',
    location: 'Panaji, Goa',
    maskedPhone: '+91 98230-XXXXX',
    fraudType: 'UPI Fraud',
    title: 'UPI Fraud — Unauthorized Merchant Collect Request',
    assignedStation: 'Panaji Cyber Crime Police Station',
    stationShort: 'Panaji Cyber Cell · High',
    investigatorName: 'Insp. R. Kulkarni · North Goa Cell',
    priority: 'High',
    bankName: 'HDFC Bank',
    bankShort: 'HDFC',
    maskedAccount: 'XXXX-4821',
    utrReference: 'UTR 6349182041XX · 11 Dec 2026',
    inboundChannel: 'UTR 6349182041XX · UPI',
    suspectIdentifier: 'mer***94@okaxis · HDFC XXXX-4821',
    outboundHop: '₹16,500 → SBI XXXX-9104',
    reportedAmount: 48500,
    frozenAmount: 32000,
    recoveredAmount: 0,
    statusLabel: 'Under Investigation',
    statusPrimaryBadge: true,
    lastUpdated: '11 December 2026',
    bankRequestId: 'REQ-BNK-00142',
    bankRequestTimestamp: '11 Dec 2026 · 10:12 IST',
    freezeStatus: 'Partial Hold Recorded',
    freezeFormOption: 'Partial Fund Freeze Recorded',
    lienReference: 'LIEN-HDFC-88412',
    acknowledged: true,
    timeline: [
      {
        stepNumber: 1,
        title: '1. Complaint Submitted',
        description:
          'Digital intake logged with ₹48,500 reported loss and initial UPI receipt.',
        state: 'Completed',
      },
      {
        stepNumber: 2,
        title: '2. Initial Review',
        description:
          'Automated triage flagged shared UPI handle across 2 related Goa complaints.',
        state: 'Completed',
      },
      {
        stepNumber: 3,
        title: '3. Investigator Assigned',
        description:
          'Assigned to Panaji Cyber Crime Police Station for priority bank coordination.',
        state: 'Completed',
      },
      {
        stepNumber: 4,
        title: '4. Bank Coordination',
        description:
          'HDFC Bank nodal desk recorded ₹32,000 confirmed hold on XXXX-4821; tracing remaining ₹16,500.',
        state: 'In Progress',
      },
      {
        stepNumber: 5,
        title: '5. Fund Recovery',
        description:
          'Awaiting bank compliance confirmation and authorized legal release instructions.',
        state: 'Awaiting Response',
      },
    ],
    evidence: [
      {
        id: 'ev-142-1',
        fileName: 'UPI_Txn_Ref_6349182041.png',
        fileSize: '1.4 MB',
        sha256: 'sha256:8f4e...c91a',
        category: 'UPI Transaction Receipt',
        uploadedAt: '11 Dec · 09:18 IST',
      },
      {
        id: 'ev-142-2',
        fileName: 'HDFC_Debit_Alert_11Dec.pdf',
        fileSize: '420 KB',
        sha256: 'sha256:3a91...d04b',
        category: 'Bank SMS / Account Statement',
        uploadedAt: '11 Dec · 09:20 IST',
      },
      {
        id: 'ev-142-3',
        fileName: 'WhatsApp_Merchant_Chat.png',
        fileSize: '890 KB',
        sha256: 'sha256:7c12...e55f',
        category: 'Suspect Chat or Call Recording',
        uploadedAt: '11 Dec · 09:24 IST',
      },
    ],
    updates: [
      {
        id: 'upd-142-1',
        title: 'Bank Coordination Update',
        timestamp: '11 Dec · 10:12 IST',
        message:
          'HDFC Bank nodal desk acknowledged freeze request and placed ₹32,000 temporary hold on linked account XXXX-4821.',
        isNew: true,
      },
      {
        id: 'upd-142-2',
        title: 'Investigator Assigned',
        timestamp: '11 Dec · 09:30 IST',
        message:
          'Panaji Cyber Crime Police Station assigned complaint CS-2026-00142 for priority triage.',
        isNew: true,
      },
    ],
  },
  {
    id: 'CS-2026-00138',
    victimName: 'Riya Dessai',
    location: 'Margao, Goa',
    maskedPhone: '+91 94224-XXXXX',
    fraudType: 'Investment Scam',
    title: 'Investment Scam — Fraudulent Equity Margin Transfer',
    assignedStation: 'Margao Cyber Crime Police Station',
    stationShort: 'Margao Cyber Cell',
    investigatorName: 'Insp. P. Sawant · South Goa Cell',
    priority: 'High',
    bankName: 'SBI',
    bankShort: 'SBI',
    maskedAccount: 'XXXX-9104',
    utrReference: 'UTR 6348091124XX · 10 Dec 2026',
    inboundChannel: 'UTR 6348091124XX · IMPS',
    suspectIdentifier: 'inv***desk@ybl · SBI XXXX-9104',
    outboundHop: '₹41,000 → ICICI XXXX-3319',
    reportedAmount: 125000,
    frozenAmount: 84000,
    recoveredAmount: 0,
    statusLabel: 'Bank Coordination',
    statusPrimaryBadge: false,
    lastUpdated: '11 December 2026',
    bankRequestId: 'REQ-BNK-00138',
    bankRequestTimestamp: '11 Dec 2026 · 08:45 IST',
    freezeStatus: 'Pending Ack',
    freezeFormOption: 'Acknowledged — Under Review',
    lienReference: 'LIEN-SBI-44219',
    acknowledged: false,
    timeline: [
      {
        stepNumber: 1,
        title: '1. Complaint Submitted',
        description:
          'Digital intake logged with ₹1,25,000 reported loss and IMPS transfer slip.',
        state: 'Completed',
      },
      {
        stepNumber: 2,
        title: '2. Initial Review',
        description:
          'Margao triage unit matched beneficiary account XXXX-9104 to outbound UPI hop.',
        state: 'Completed',
      },
      {
        stepNumber: 3,
        title: '3. Investigator Assigned',
        description:
          'Assigned to Margao Cyber Crime Police Station for inter-bank lien dispatch.',
        state: 'Completed',
      },
      {
        stepNumber: 4,
        title: '4. Bank Coordination',
        description:
          'SBI nodal desk flagged ₹84,000 provisional balance; awaiting formal acknowledgment.',
        state: 'In Progress',
      },
      {
        stepNumber: 5,
        title: '5. Fund Recovery',
        description:
          'Awaiting signed lien confirmation and court release directive.',
        state: 'Awaiting Response',
      },
    ],
    evidence: [
      {
        id: 'ev-138-1',
        fileName: 'IMPS_Receipt_125000.pdf',
        fileSize: '610 KB',
        sha256: 'sha256:5b21...a81c',
        category: 'UPI Transaction Receipt',
        uploadedAt: '10 Dec · 19:40 IST',
      },
      {
        id: 'ev-138-2',
        fileName: 'Broker_Portal_Screens.png',
        fileSize: '1.8 MB',
        sha256: 'sha256:9d03...f42e',
        category: 'Additional Information',
        uploadedAt: '10 Dec · 19:45 IST',
      },
    ],
    updates: [
      {
        id: 'upd-138-1',
        title: 'Freeze Directive Dispatched',
        timestamp: '11 Dec · 08:45 IST',
        message:
          'Margao Cyber Cell issued urgent freeze request REQ-BNK-00138 to SBI nodal desk for account XXXX-9104.',
        isNew: true,
      },
    ],
  },
  {
    id: 'CS-2026-00131',
    victimName: 'Neel Kamat',
    location: 'Mapusa, Goa',
    maskedPhone: '+91 97651-XXXXX',
    fraudType: 'Phishing',
    title: 'Phishing — Spoofed KYC Portal Credential Capture',
    assignedStation: 'Mapusa Cyber Crime Police Station',
    stationShort: 'Mapusa Cyber Cell',
    investigatorName: 'PSI V. Shirodkar · North Goa Cell',
    priority: 'Medium',
    bankName: 'ICICI Bank',
    bankShort: 'ICICI',
    maskedAccount: 'XXXX-3319',
    utrReference: 'UTR 6347021988XX · 09 Dec 2026',
    inboundChannel: 'UTR 6347021988XX · NEFT',
    suspectIdentifier: 'kyc***alert@icici · ICICI XXXX-3319',
    outboundHop: '₹13,500 → Wallet Off-Ramp',
    reportedAmount: 32000,
    frozenAmount: 18500,
    recoveredAmount: 0,
    statusLabel: 'Under Investigation',
    statusPrimaryBadge: false,
    lastUpdated: '10 December 2026',
    bankRequestId: 'REQ-BNK-00131',
    bankRequestTimestamp: '10 Dec 2026 · 14:20 IST',
    freezeStatus: 'Info Submitted',
    freezeFormOption: 'Partial Fund Freeze Recorded',
    lienReference: 'LIEN-ICICI-31902',
    acknowledged: true,
    timeline: [
      {
        stepNumber: 1,
        title: '1. Complaint Submitted',
        description:
          'Victim submitted phishing SMS headers and ₹32,000 unauthorized debit record.',
        state: 'Completed',
      },
      {
        stepNumber: 2,
        title: '2. Initial Review',
        description:
          'Phishing domain telemetry preserved and linked to ICICI XXXX-3319.',
        state: 'Completed',
      },
      {
        stepNumber: 3,
        title: '3. Investigator Assigned',
        description:
          'Assigned to Mapusa Cyber Cell for account KYC trail verification.',
        state: 'Completed',
      },
      {
        stepNumber: 4,
        title: '4. Bank Coordination',
        description:
          'ICICI Bank submitted transaction trail and recorded ₹18,500 hold.',
        state: 'In Progress',
      },
      {
        stepNumber: 5,
        title: '5. Fund Recovery',
        description:
          'Pending judicial authorization for ₹18,500 refund release.',
        state: 'Awaiting Response',
      },
    ],
    evidence: [
      {
        id: 'ev-131-1',
        fileName: 'Phishing_SMS_Header_Log.png',
        fileSize: '540 KB',
        sha256: 'sha256:2c77...b19d',
        category: 'Bank SMS / Account Statement',
        uploadedAt: '09 Dec · 17:10 IST',
      },
    ],
    updates: [
      {
        id: 'upd-131-1',
        title: 'Transaction Information Submitted',
        timestamp: '10 Dec · 14:20 IST',
        message:
          'ICICI Bank uploaded masked beneficiary KYC trail and confirmed ₹18,500 hold under LIEN-ICICI-31902.',
        isNew: false,
      },
    ],
  },
  {
    id: 'CS-2026-00125',
    victimName: 'Meera Naik',
    location: 'Vasco, Goa',
    maskedPhone: '+91 98902-XXXXX',
    fraudType: 'UPI Fraud',
    title: 'UPI Fraud — Fake Refund QR Authorization',
    assignedStation: 'Vasco Cyber Crime Police Station',
    stationShort: 'Vasco Cyber Cell',
    investigatorName: 'Insp. A. Fernandes · South Goa Cell',
    priority: 'Standard',
    bankName: 'Axis Bank',
    bankShort: 'Axis',
    maskedAccount: 'XXXX-7740',
    utrReference: 'UTR 6345901172XX · 08 Dec 2026',
    inboundChannel: 'UTR 6345901172XX · UPI',
    suspectIdentifier: 'ref***pay@okaxis · Axis XXXX-7740',
    outboundHop: '₹22,500 → Withdrawn ATM',
    reportedAmount: 67500,
    frozenAmount: 45000,
    recoveredAmount: 45000,
    statusLabel: 'Partially Recovered',
    statusPrimaryBadge: true,
    lastUpdated: '10 December 2026',
    bankRequestId: 'REQ-BNK-00125',
    bankRequestTimestamp: '10 Dec 2026 · 16:40 IST',
    freezeStatus: 'Recovered ₹45,000',
    freezeFormOption: 'Recovery Released',
    lienReference: 'LIEN-AXIS-77401',
    acknowledged: true,
    timeline: [
      {
        stepNumber: 1,
        title: '1. Complaint Submitted',
        description:
          'Reported ₹67,500 unauthorized QR collect loss at Vasco Cyber Cell.',
        state: 'Completed',
      },
      {
        stepNumber: 2,
        title: '2. Initial Review',
        description:
          'Verified transaction UTR and traced funds to Axis XXXX-7740.',
        state: 'Completed',
      },
      {
        stepNumber: 3,
        title: '3. Investigator Assigned',
        description:
          'Vasco Cyber Cell issued immediate freeze order within 18 minutes.',
        state: 'Completed',
      },
      {
        stepNumber: 4,
        title: '4. Bank Coordination',
        description:
          'Axis Bank placed full lien on remaining ₹45,000 balance (LIEN-AXIS-77401).',
        state: 'Completed',
      },
      {
        stepNumber: 5,
        title: '5. Fund Recovery',
        description:
          '₹45,000 released back to victim source account per court order.',
        state: 'Completed',
      },
    ],
    evidence: [
      {
        id: 'ev-125-1',
        fileName: 'Axis_Lien_Release_Order.pdf',
        fileSize: '780 KB',
        sha256: 'sha256:4e11...90aa',
        category: 'Bank SMS / Account Statement',
        uploadedAt: '10 Dec · 16:40 IST',
      },
    ],
    updates: [
      {
        id: 'upd-125-1',
        title: 'Recovery Released',
        timestamp: '10 Dec · 16:40 IST',
        message:
          'Axis Bank completed ₹45,000 recovery release confirmation against Vasco Cyber Cell authorization order.',
        isNew: false,
      },
    ],
  },
];

export const INITIAL_BANK_LOGS: BankComplianceEntry[] = [
  {
    id: 'log-1',
    caseId: 'CS-2026-00142',
    bankAccount: 'HDFC XXXX-4821',
    timestamp: '11 Dec · 10:12 IST',
    summary:
      'Recorded ₹32,000 partial freeze (LIEN-HDFC-88412) and uploaded signed transaction trail for Panaji Cyber Crime Police Station.',
    attachmentName: 'HDFC_Lien_88412_Signed.pdf',
    attachmentHash: 'sha256:6a09...11bc',
  },
  {
    id: 'log-2',
    caseId: 'CS-2026-00125',
    bankAccount: 'Axis XXXX-7740',
    timestamp: '10 Dec · 16:40 IST',
    summary:
      'Completed ₹45,000 recovery release confirmation against Vasco Cyber Cell authorization order.',
    attachmentName: 'Axis_Release_77401.pdf',
    attachmentHash: 'sha256:4e11...90aa',
  },
];

export const FRAUD_NETWORK_CLUSTERS: FraudNetworkCluster[] = [
  {
    id: 'NET-GOA-01',
    identifier: 'SBI XXXX-9104 / mer***94@okaxis',
    identifierType: 'Beneficiary Account',
    linkedCaseIds: ['CS-2026-00142', 'CS-2026-00138'],
    totalExposure: 173500,
    primaryBank: 'HDFC → SBI Hop',
    stationLead: 'Panaji & Margao Cyber Cells',
  },
  {
    id: 'NET-GOA-02',
    identifier: 'ICICI XXXX-3319',
    identifierType: 'Beneficiary Account',
    linkedCaseIds: ['CS-2026-00138', 'CS-2026-00131'],
    totalExposure: 157000,
    primaryBank: 'SBI → ICICI Hop',
    stationLead: 'Margao & Mapusa Cyber Cells',
  },
];
