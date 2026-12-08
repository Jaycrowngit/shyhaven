'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, isApiError } from '@/lib/api';
import { requireUser } from '@/lib/dal';
import type { FormState } from '@/lib/form-state';
import {
  changePasswordSchema,
  deleteAccountSchema,
  emailCodeSchema,
  emailSchema,
  fieldErrors,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  profileSchema,
} from '@/lib/schemas';
import { clearSession } from '@/lib/session';

/**
 * The profile page's actions, for tenants and landlords alike. Each one checks the session itself: the page being
 * signed-in only is not a security boundary.
 */

const message = (e: unknown, fallback: string) => (isApiError(e) ? e.message : fallback);

async function signedIn() {
  return requireUser('/tenant/profile');
}

// ---------------------------------------------------------------- Name

export async function updateNameAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { token } = await signedIn();
  const parsed = profileSchema.safeParse({ name: formData.get('name') });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  try {
    await api.updateProfile(token, parsed.data);
  } catch (e) {
    return { error: message(e, 'We couldn’t save your name. Please try again.') };
  }
  refresh();
  return { success: 'Name saved.' };
}

// ---------------------------------------------------------------- Email: send a code, then confirm it

export interface EmailState extends FormState {
  step: 'enter' | 'verify';
  email?: string;
  sentTo?: string;
}

/** One form, two steps: send a code to the new email, then confirm it. `intent=back` returns to the first step. */
export async function emailAction(prev: EmailState, formData: FormData): Promise<EmailState> {
  const { token } = await signedIn();
  if (formData.get('intent') === 'back') return { step: 'enter' };

  if (prev.step === 'enter') {
    const parsed = emailSchema.safeParse({ email: formData.get('email') });
    if (!parsed.success) return { step: 'enter', fields: fieldErrors(parsed.error) };
    try {
      const res = await api.requestOtp({ channel: 'email', destination: parsed.data.email });
      return { step: 'verify', email: parsed.data.email, sentTo: res.sentTo };
    } catch (e) {
      return { step: 'enter', error: message(e, 'We couldn’t send a code. Please try again.') };
    }
  }

  const parsed = emailCodeSchema.safeParse({ email: prev.email, code: formData.get('code') });
  if (!parsed.success) return { ...prev, error: undefined, fields: fieldErrors(parsed.error) };
  try {
    await api.setEmail(token, parsed.data);
  } catch (e) {
    return { ...prev, fields: undefined, error: message(e, 'We couldn’t confirm that code. Please try again.') };
  }
  refresh();
  return { step: 'enter', success: `Email saved: ${parsed.data.email}` };
}

// ---------------------------------------------------------------- Photo

export async function uploadPhotoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { token } = await signedIn();
  const photo = formData.get('photo');
  if (!(photo instanceof Blob) || photo.size === 0) return { error: 'Choose a photo first.' };
  if (!(PHOTO_TYPES as readonly string[]).includes(photo.type)) return { error: 'Use a JPEG, PNG or WebP photo.' };
  if (photo.size > PHOTO_MAX_BYTES) return { error: 'That photo is too large. Try a smaller one.' };

  try {
    const { key, uploadUrl } = await api.photoUploadUrl(token, photo.type);
    // The stand-in API used in tests has nowhere to upload to.
    if (!uploadUrl.startsWith('mock://')) {
      const res = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': photo.type },
        body: Buffer.from(await photo.arrayBuffer()),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) return { error: 'We couldn’t upload your photo. Please try again.' };
    }
    await api.setPhoto(token, key);
  } catch (e) {
    return { error: message(e, 'We couldn’t upload your photo. Please try again.') };
  }
  refresh();
  return { success: 'Photo updated.' };
}

export async function removePhotoAction(): Promise<FormState> {
  const { token } = await signedIn();
  try {
    await api.removePhoto(token);
  } catch (e) {
    return { error: message(e, 'We couldn’t remove your photo. Please try again.') };
  }
  refresh();
  return { success: 'Photo removed.' };
}

// ---------------------------------------------------------------- Password

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { token, user } = await signedIn();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: user.hasPassword === false ? undefined : (formData.get('currentPassword') ?? ''),
    newPassword: formData.get('newPassword'),
    confirm: formData.get('confirm'),
  });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  try {
    await api.changePassword(token, { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword });
  } catch (e) {
    if (isApiError(e) && e.fields) return { fields: e.fields };
    return { error: message(e, 'We couldn’t change your password. Please try again.') };
  }
  refresh();
  return { success: 'Password changed. You’ve been signed out on every other device.' };
}

// ---------------------------------------------------------------- Delete account

export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { token } = await signedIn();
  const parsed = deleteAccountSchema.safeParse({ confirm: formData.get('confirm') });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  try {
    await api.deleteAccount(token);
  } catch (e) {
    return { error: message(e, 'We couldn’t delete your account. Please try again.') };
  }
  await clearSession();
  redirect('/sign-in?deleted=1');
}
