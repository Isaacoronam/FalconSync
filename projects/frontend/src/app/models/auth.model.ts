import type { LegalConsentDocument } from './legal.model';

export type UserRole =
  | 'user'
  | 'moderator'
  | 'historian'
  | 'inspector'
  | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  surname?: string | null;
  username?: string | null;
  email: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  accountStatus?: 'pending_email' | 'pending_consent' | 'active' | 'legacy' | 'deleted';
  emailVerified?: boolean;
  legalConsentAt?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  data: {
    user: AuthUser;
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
  };
}

export interface AuthMeResponse {
  data: {
    user: AuthUser;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  surname: string;
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface DeleteAccountPayload {
  password: string;
  confirmation: string;
}

export interface RegisterResponse {
  data: {
    user: AuthUser;
    requiresEmailVerification: boolean;
    emailSent: boolean;
    verificationExpiresInSeconds: number;
  };
}

export interface VerifyEmailResponse {
  data: {
    status: 'pending_consent';
    consentTicket: string;
    expiresIn: number;
    documents: LegalConsentDocument[];
    user: AuthUser;
  };
}

export interface ConsentPayload {
  ticket: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  termsVersion: string;
  privacyVersion: string;
}

export interface ConsentSessionResponse extends AuthSessionResponse {
  data: AuthSessionResponse['data'] & {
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


