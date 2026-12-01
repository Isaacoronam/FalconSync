export type LegalSlug =
  | 'aviso-legal'
  | 'terminos'
  | 'privacidad'
  | 'cookies'
  | 'reembolsos';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  items: string[];
}

export interface LegalDocument {
  id: string;
  slug: LegalSlug;
  title: string;
  summary: string;
  version: string;
  effectiveAt: string;
  contentHash: string;
  sections: LegalSection[];
  publishedAt: string;
}

export interface LegalConsentDocument {
  slug: 'terminos' | 'privacidad';
  title: string;
  version: string;
  contentHash: string;
}

export interface LegalAcceptedDocument {
  slug: string;
  title: string;
  version: string;
  acceptedAt: string | null;
}

export interface LegalStatus {
  profileHash: string;
  accountStatus: string;
  emailVerified: boolean;
  legalConsentAt: string | null;
  documents: LegalConsentDocument[];
  accepted: LegalAcceptedDocument[];
  pending: LegalConsentDocument[];
  reconsentRequired: boolean;
}

export interface LegalAcceptPayload {
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  termsVersion: string;
  privacyVersion: string;
}

export interface LegalAcceptResponse {
  data: {
    legal: LegalStatus;
    consent: {
      acceptedAt: string;
      documents: Array<{
        slug: string;
        version: string;
        contentHash: string;
      }>;
    };
  };
}

export interface LegalDocumentsResponse {
  data: {
    documents: LegalDocument[];
  };
}

export interface LegalDocumentResponse {
  data: {
    document: LegalDocument;
  };
}

export interface LegalStatusResponse {
  data: {
    legal: LegalStatus;
  };
}
