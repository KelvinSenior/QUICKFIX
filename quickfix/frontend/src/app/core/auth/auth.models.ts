export type Role = 'customer' | 'professional' | 'admin';

export type VerificationStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'suspended';

export interface ProfessionalSummary {
  slug: string;
  display_name: string;
  verification_status: VerificationStatus;
}

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone_number: string | null;
  role: Role;
  date_joined: string;
  email_verified: boolean;
  professional: ProfessionalSummary | null;
}

export interface AuthSession {
  access: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CustomerRegistration {
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string | null;
  password: string;
}

export interface ProfessionalRegistration extends CustomerRegistration {
  phone_number: string;
  business_name?: string;
}

export interface ProfileUpdate {
  first_name?: string;
  last_name?: string;
  phone_number?: string | null;
}

export interface PasswordChange {
  current_password: string;
  new_password: string;
}

export interface PasswordResetConfirm {
  uid: string;
  token: string;
  new_password: string;
}
