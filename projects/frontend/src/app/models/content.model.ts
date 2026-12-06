export type ContentProposalStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export type ContentReviewDecision = 'approve' | 'reject';

export interface ContentCitation {
  title: string;
  publisher: string;
  author: string;
  url: string;
  publishedAt: string | null;
  accessedAt: string | null;
}

export interface ContentFields {
  historicalPeriod: string;
  historicalStory: string;
  whatIs: string;
  interestingFacts: string[];
  visitorInfo: string;
  contentSources: string[];
  contentCitations: ContentCitation[];
}

export interface ContentTarget {
  id: string;
  title: string;
  slug: string;
  historicalPeriod: string;
  contentReviewedAt: string | null;
}

export interface ContentTargetDetail extends ContentTarget {
  fields: ContentFields;
}

export interface ContentPerson {
  id: string;
  name: string;
  surname: string;
}

export interface ContentLocation {
  id: string;
  title: string;
  slug: string | null;
}

export interface ContentProposalSummary {
  id: string;
  locationId: string | null;
  authorId: string | null;
  reviewerId: string | null;
  location: ContentLocation | null;
  author: ContentPerson | null;
  reviewer: ContentPerson | null;
  status: ContentProposalStatus;
  version: number;
  changeSummary: string;
  reviewComment: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentProposal extends ContentProposalSummary {
  baseSnapshot: ContentFields;
  proposed: ContentFields;
}

export interface ContentProposalPayload {
  locationId?: string;
  proposed?: Partial<ContentFields>;
  changeSummary?: string;
}

export interface ContentListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  scope: 'mine' | 'review';
}

export interface ContentListResponse {
  data: ContentProposalSummary[];
  meta: ContentListMeta;
}

export interface ContentDetailResponse {
  data: ContentProposal;
}

export interface ContentTargetsResponse {
  data: ContentTarget[];
}

export interface ContentTargetDetailResponse {
  data: ContentTargetDetail;
}
