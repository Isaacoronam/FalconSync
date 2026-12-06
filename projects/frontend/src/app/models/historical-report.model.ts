export type HistoricalReportCategory =
  'missing_source' | 'date' | 'attribution' | 'rights' | 'classification' | 'other';

export type HistoricalReportPriority = 'low' | 'normal' | 'high';

export type HistoricalReportStatus = 'open' | 'accepted' | 'rejected' | 'resolved';

export type HistoricalReportDecision = 'accept' | 'reject';

export interface HistoricalReportSourceRef {
  title: string;
  url: string;
  author: string;
  publisher: string;
}

export interface HistoricalReportPerson {
  id: string;
  name: string;
  surname: string;
}

export interface HistoricalReportLocation {
  id: string;
  title: string;
  slug: string | null;
}

export interface HistoricalReportProposalSummary {
  id: string;
  status: string;
  changeSummary: string;
}

export interface HistoricalReport {
  id: string;
  locationId: string | null;
  authorId: string | null;
  reviewerId: string | null;
  contentProposalId: string | null;
  location: HistoricalReportLocation | null;
  author: HistoricalReportPerson | null;
  reviewer: HistoricalReportPerson | null;
  contentProposal: HistoricalReportProposalSummary | null;
  category: HistoricalReportCategory;
  title: string;
  description: string;
  priority: HistoricalReportPriority;
  sourceRefs: HistoricalReportSourceRef[];
  status: HistoricalReportStatus;
  version: number;
  reviewComment: string;
  reviewedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HistoricalReportPayload {
  locationId?: string;
  category?: HistoricalReportCategory;
  title?: string;
  description?: string;
  priority?: HistoricalReportPriority;
  sourceRefs?: HistoricalReportSourceRef[];
}

export interface HistoricalReportListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  scope: 'mine' | 'review';
}

export interface HistoricalReportListResponse {
  data: HistoricalReport[];
  meta: HistoricalReportListMeta;
}

export interface HistoricalReportResponse {
  data: HistoricalReport;
}
