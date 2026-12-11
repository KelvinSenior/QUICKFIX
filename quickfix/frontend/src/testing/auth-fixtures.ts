import { AuthSession, User } from '../app/core/auth/auth.models';

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'b6a4f0d2-0000-4000-8000-000000000001',
    email: 'ama.owusu@example.com',
    first_name: 'Ama',
    last_name: 'Owusu',
    full_name: 'Ama Owusu',
    phone_number: '+233241234567',
    role: 'customer',
    date_joined: '2026-12-01T10:00:00Z',
    email_verified: false,
    professional: null,
    ...overrides,
  };
}

export function makeSession(overrides: Partial<User> = {}, access = 'access-token-1'): AuthSession {
  return { access, user: makeUser(overrides) };
}
