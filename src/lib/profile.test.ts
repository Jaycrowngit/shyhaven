import { describe, expect, it } from 'vitest';
import { formatPhoneForDisplay } from './format';
import { changePasswordSchema, deleteAccountSchema, emailSchema } from './schemas';

describe('profile forms', () => {
  it('writes phone numbers the Nigerian way', () => {
    expect(formatPhoneForDisplay('+2348031234567')).toBe('0803 123 4567');
    expect(formatPhoneForDisplay('+447700900123')).toBe('+447700900123');
  });

  it('lower-cases and checks email addresses', () => {
    expect(emailSchema.parse({ email: '  Ada@Example.COM ' }).email).toBe('ada@example.com');
    expect(emailSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
  });

  it('needs the current password when the account has one, a strong new one, and a matching confirmation', () => {
    const errors = (v: object) => changePasswordSchema.safeParse(v).error?.issues.map((i) => i.path[0]) ?? [];
    expect(errors({ currentPassword: '', newPassword: 'Newhome2027', confirm: 'Newhome2027' })).toEqual(['currentPassword']);
    expect(errors({ currentPassword: 'Old1234567', newPassword: 'short1', confirm: 'short1' })).toContain('newPassword');
    expect(errors({ currentPassword: 'Old1234567', newPassword: 'Newhome2027', confirm: 'Newhome2028' })).toEqual(['confirm']);
    expect(errors({ currentPassword: 'Newhome2027', newPassword: 'Newhome2027', confirm: 'Newhome2027' })).toEqual(['newPassword']);
    // Accounts that only used codes set their first password without a current one.
    expect(errors({ newPassword: 'Newhome2027', confirm: 'Newhome2027' })).toEqual([]);
  });

  it('only deletes after typing DELETE exactly', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'delete' }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirm: 'DELETE' }).success).toBe(true);
  });
});
