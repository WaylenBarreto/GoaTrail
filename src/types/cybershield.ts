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
  ocrMethod?: string;
  extractedTextPreview?: string;
  chunkCount?: number;
  extractedIdentifiers?: string[];
}

export interface Neo4jGraphNode {
  id: string;
  label: string;
  type: 'Case' | 'Victim' | 'Identifier' | 'Bank' | 'Transaction' | 'Document';
  meta?: Record<string, unknown>;
}

export interface Neo4jGraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
}

export interface CampaignPattern {
  id: string;
  title: string;
  patternType:
    | 'SHARED_MULE_HUB'
    | 'MULTI_HOP_CASCADE'
    | 'CIRCULAR_SWEEP'
    | 'SINGLE_INCIDENT_LEAD';
  patternLabel: string;
  severity: 'Critical' | 'High' | 'Elevated';
  confidenceScore: number;
  totalExposure: number;
  frozenAmount: number;
  caseCount: number;
  caseIds: string[];
  victimCount: number;
  bankChain: string[];
  sharedIdentifiers: string[];
  fraudTypes?: string[];
  nodeIds: string[];
  edgeIds: string[];
  summary: string;
}

export interface CampaignLinkerResponse {
  connected: boolean;
  campaigns: CampaignPattern[];
  tacticalBrief?: string;
  analyzedAt?: string;
  stats?: { nodeCount: number; edgeCount: number; campaignCount?: number };
}

export interface Neo4jGraphData {
  connected: boolean;
  nodes: Neo4jGraphNode[];
  edges: Neo4jGraphEdge[];
  clusters: FraudNetworkCluster[];
  campaigns?: CampaignPattern[];
  stats: { nodeCount: number; edgeCount: number; campaignCount?: number };
}

export interface RagQueryResult {
  answer: string;
  citations: Array<{
    caseId: string;
    fileName: string;
    sha256: string;
    chunkIndex: number;
    ocrMethod?: string;
    excerpt: string;
  }>;
  model: string;
  retrievedChunks: number;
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
  groqAnalysis?: {
    summary: string;
    recommendedAction: string;
    model: string;
    analyzedAt: string;
  };
  urlAnalysis?: {
    url: string;
    domain: string;
    riskScore: number;
    riskLabel: string;
    indicators: string[];
    analyzedAt: string;
  };
  slaEscalated?: boolean;
  createdAtMs?: number;
}

export interface RepeatOffenderAlert {
  id: string;
  caseId: string;
  identifier: string;
  matchedCaseIds: string[];
  severity: string;
  message: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface CaseNotification {
  id: string;
  caseId: string;
  recipient: string;
  channel: string;
  title: string;
  message: string;
  timestamp: string;
  status: string;
}

export interface UrlAnalysisResult {
  url: string;
  domain: string;
  riskScore: number;
  riskLabel: string;
  indicators: string[];
}

export interface InstitutionUnit {
  id: string;
  name: string;
  lead: string;
  protocol: string;
  status: 'Active' | 'Maintenance';
}

export interface RegisteredUserRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: string;
  role: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string;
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
