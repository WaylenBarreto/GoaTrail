export type PortalView = 'landing' | 'victim' | 'investigator' | 'bank' | 'admin';

export type TimelineStepState = 'Completed' | 'In Progress' | 'Awaiting Response';

export interface TimelineStep {
  stepNumber: number;
  title: string;
  description: string;
  state: TimelineStepState;
}

export interface EvidenceItem {
  id: string;
  fileName: string;
  fileSize: string;
  sha256: string;
  category: string;
  note?: string;
  uploadedAt: string;
}

export interface AuthorizedUpdate {
  id: string;
  title: string;
  timestamp: string;
  message: string;
  isNew?: boolean;
}

export type BankFreezeStatusLabel =
  | 'Pending Ack'
  | 'Acknowledged — Under Review'
  | 'Partial Hold Recorded'
  | 'Partial Fund Freeze Recorded'
  | 'Full Fund Freeze Recorded'
  | 'Info Submitted'
  | 'No Balance Available'
  | 'Recovered ₹45,000'
  | 'Recovery Released';

export interface BankComplianceEntry {
  id: string;
  caseId: string;
  bankAccount: string;
  timestamp: string;
  summary: string;
  attachmentName?: string;
  attachmentHash?: string;
}

export interface ComplaintRecord {
  id: string;
  victimName: string;
  location: string;
  maskedPhone: string;
  fraudType: string;
  title: string;
  assignedStation: string;
  stationShort: string;
  investigatorName: string;
  priority: 'High' | 'Medium' | 'Standard';
  bankName: string;
  bankShort: string;
  maskedAccount: string;
  utrReference: string;
  inboundChannel: string;
  suspectIdentifier: string;
  outboundHop: string;
  reportedAmount: number;
  frozenAmount: number;
  recoveredAmount: number;
  statusLabel: string;
  statusPrimaryBadge: boolean;
  lastUpdated: string;
  bankRequestId: string;
  bankRequestTimestamp: string;
  freezeStatus: BankFreezeStatusLabel;
  freezeFormOption: string;
  lienReference: string;
  acknowledged: boolean;
  timeline: TimelineStep[];
  evidence: EvidenceItem[];
  updates: AuthorizedUpdate[];
}

export interface FraudNetworkCluster {
  id: string;
  identifier: string;
  identifierType: 'UPI Handle' | 'Beneficiary Account' | 'Phone Number';
  linkedCaseIds: string[];
  totalExposure: number;
  primaryBank: string;
  stationLead: string;
}
