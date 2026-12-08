'use client';

import { startTransition, useActionState, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import {
  changePasswordAction,
  deleteAccountAction,
  emailAction,
  type EmailState,
  removePhotoAction,
  updateNameAction,
  uploadPhotoAction,
} from '@/app/actions/profile';
import { CodeField, PasswordField } from '@/components/auth/fields';
import { Avatar } from '@/components/avatar';
import { SubmitButton } from '@/components/submit-button';
import { Alert, btn, CameraIcon, CheckIcon, input } from '@/components/ui';
import type { FormState } from '@/lib/form-state';
import { initialFormState } from '@/lib/form-state';

/** Calls `onDone` once each time an action returns a success. */
function useOnSuccess(state: FormState, onDone: () => void) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (state.success) done();
  }, [state]);
}

// ---------------------------------------------------------------- Photo, in the header

const PHOTO_MAX_SIDE = 800;

/** Shrinks the photo to a JPEG at most 800px on its longest side, so uploads stay small on mobile data. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('encode');
  return blob;
}

/** The big avatar: tap it to choose a new photo. */
export function PhotoPicker({ label, photoUrl }: { label: string; photoUrl: string | null }) {
  const [upload, uploadAction, uploading] = useActionState(uploadPhotoAction, initialFormState);
  const [removal, removeAction, removing] = useActionState(removePhotoAction, initialFormState);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = uploading || removing;

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    let small: Blob;
    try {
      small = await shrink(file);
    } catch {
      return setError('That photo couldn’t be read. Try a JPEG or PNG.');
    }
    setPreview(URL.createObjectURL(small));
    const fd = new FormData();
    fd.set('photo', small, 'photo.jpg');
    startTransition(() => uploadAction(fd));
  }

  const failed = error ?? upload.error ?? removal.error;
  const shown = removing || removal.success ? null : preview && !upload.error ? preview : photoUrl;
  return (
    <div className="flex flex-col items-center gap-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        id="photo-file"
        tabIndex={-1}
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="group relative rounded-full ring-4 ring-white/15 focus-visible:ring-accent focus-visible:outline-none"
        aria-label={photoUrl ? 'Change your photo' : 'Add a photo'}
      >
        <Avatar label={label} photoUrl={shown} size={104} />
        <span className="absolute inset-0 rounded-full bg-navy/0 transition-colors group-hover:bg-navy/30" aria-hidden />
        <span className="absolute right-0.5 bottom-0.5 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-navy bg-accent text-[var(--sh-amber-ink)]">
          {busy ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <CameraIcon className="h-4 w-4" />
          )}
        </span>
      </button>
      {photoUrl && !busy && !removal.success && (
        <button
          type="button"
          className="text-xs text-white/60 underline-offset-2 hover:text-white hover:underline"
          onClick={() => {
            setPreview(null);
            startTransition(() => removeAction());
          }}
        >
          Remove photo
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {uploading ? 'Uploading your photo' : upload.success ?? removal.success ?? ''}
      </p>
      {failed && (
        <p className="max-w-[200px] text-center text-xs text-[#FFB4AB]" role="alert">
          {failed}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Settings rows

/** One setting: label and current value, with a button that opens its form in place. */
function Row({
  label,
  value,
  actionLabel,
  form,
  saved,
}: {
  label: string;
  value: ReactNode;
  actionLabel?: string;
  form?: (close: () => void) => ReactNode;
  saved?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  return (
    <div className="flex flex-col gap-4 px-5 py-4 sm:px-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
          <p className="text-sm text-muted sm:w-40 sm:shrink-0">{label}</p>
          <div className="flex min-w-0 items-center gap-2 text-[15px] font-medium">
            <span className="truncate">{value}</span>
            {(saved || justSaved) && !open && (
              <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-verified">
                <CheckIcon className="h-3.5 w-3.5" /> Saved
              </span>
            )}
          </div>
        </div>
        {form && actionLabel && !open && (
          <button type="button" onClick={() => (setOpen(true), setJustSaved(false))} className="shrink-0 text-sm font-semibold text-primary hover:underline">
            {actionLabel}
          </button>
        )}
      </div>
      {open && form && (
        <div className="sm:pl-46">
          {form(() => {
            setOpen(false);
            setJustSaved(true);
          })}
          <button type="button" onClick={() => setOpen(false)} className="mt-3 text-sm text-muted hover:text-text">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

export function NameRow({ name }: { name: string | null }) {
  return <Row label="Full name" value={name || <span className="text-muted">Not added</span>} actionLabel="Edit" form={(close) => <NameForm name={name ?? ''} onDone={close} />} />;
}

export function EmailRow({ email }: { email: string | null }) {
  return (
    <Row
      label="Email"
      value={email || <span className="font-normal text-muted">Add one to pay rent and get receipts</span>}
      actionLabel={email ? 'Change' : 'Add'}
      form={(close) => <EmailForm email={email} onDone={close} />}
    />
  );
}

export function PasswordRow({ hasPassword }: { hasPassword: boolean }) {
  return (
    <Row
      label="Password"
      value={hasPassword ? <span className="tracking-[0.2em]">••••••••</span> : <span className="font-normal text-muted">Not set</span>}
      actionLabel={hasPassword ? 'Change' : 'Set'}
      form={(close) => <PasswordForm hasPassword={hasPassword} onDone={close} />}
    />
  );
}

export function StaticRow({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <Row
      label={label}
      value={
        <>
          {value}
          {note && <span className="ml-2 text-xs font-normal text-muted">{note}</span>}
        </>
      }
    />
  );
}

// ---------------------------------------------------------------- The forms inside the rows

function NameForm({ name, onDone }: { name: string; onDone: () => void }) {
  const [state, action] = useActionState(updateNameAction, initialFormState);
  useOnSuccess(state, onDone);
  return (
    <form action={action} className="flex max-w-md flex-col gap-2 sm:flex-row" noValidate>
      <label htmlFor="name" className="sr-only">
        Full name
      </label>
      <input
        id="name"
        name="name"
        defaultValue={name}
        autoComplete="name"
        autoFocus
        required
        maxLength={80}
        className={input}
        aria-invalid={!!state.fields?.name}
        aria-describedby={state.fields?.name ? 'name-error' : undefined}
      />
      <SubmitButton className={`${btn.primary} shrink-0`} pendingLabel="Saving…">
        Save
      </SubmitButton>
      <Problem id="name-error" text={state.fields?.name ?? state.error} />
    </form>
  );
}

function EmailForm({ email, onDone }: { email: string | null; onDone: () => void }) {
  const [state, action] = useActionState(emailAction, { step: 'enter' } as EmailState);
  useOnSuccess(state, onDone);

  if (state.step === 'verify') {
    return (
      <form action={action} className="flex max-w-md flex-col gap-3" noValidate>
        <p className="text-sm text-muted">
          Enter the code we sent to <strong className="text-text">{state.sentTo ?? state.email}</strong>.
        </p>
        <CodeField error={state.fields?.code} />
        {state.error && <Alert tone="danger">{state.error}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton className={btn.primary} pendingLabel="Checking…">
            Confirm
          </SubmitButton>
          <SubmitButton className="text-sm font-semibold text-primary hover:underline" name="intent" value="back" pendingLabel="…">
            Use another email
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <form action={action} className="flex max-w-md flex-col gap-2 sm:flex-row" noValidate>
      <label htmlFor="email" className="sr-only">
        Email address
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={email ?? 'you@example.com'}
        autoFocus
        required
        className={input}
        aria-invalid={!!state.fields?.email}
        aria-describedby={state.fields?.email ? 'email-error' : undefined}
      />
      <SubmitButton className={`${btn.primary} shrink-0`} pendingLabel="Sending…">
        Send code
      </SubmitButton>
      <Problem id="email-error" text={state.fields?.email ?? state.error} />
    </form>
  );
}

function PasswordForm({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const [state, action] = useActionState(changePasswordAction, initialFormState);
  useOnSuccess(state, onDone);
  return (
    <form action={action} className="flex max-w-md flex-col gap-4" noValidate>
      {hasPassword && (
        <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" autoFocus error={state.fields?.currentPassword} />
      )}
      <PasswordField name="newPassword" label="New password" autoComplete="new-password" isNew autoFocus={!hasPassword} error={state.fields?.newPassword} />
      <PasswordField name="confirm" label="Confirm new password" autoComplete="new-password" error={state.fields?.confirm} />
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <SubmitButton className={`${btn.primary} self-start`} pendingLabel="Saving…">
        Save password
      </SubmitButton>
      <p className="text-xs text-muted">You’ll stay signed in here and be signed out everywhere else.</p>
    </form>
  );
}

function Problem({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="text-sm text-danger sm:basis-full" role="alert">
      {text}
    </p>
  );
}

// ---------------------------------------------------------------- Delete account

export function DeleteAccount() {
  const [state, action] = useActionState(deleteAccountAction, initialFormState);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="self-start text-sm font-medium text-danger hover:underline" onClick={() => setOpen(true)}>
        Delete account
      </button>
    );
  }
  return (
    <form action={action} className="flex max-w-md flex-col gap-3 rounded-[14px] border border-danger/30 bg-danger/5 p-5" noValidate>
      <p className="font-semibold text-danger">Delete your account?</p>
      <p className="text-sm text-muted">
        Your details and photo are removed and you’re signed out everywhere. This can’t be undone. Not possible while we
        hold money for one of your bookings.
      </p>
      <label htmlFor="confirm-delete" className="text-sm font-semibold">
        Type DELETE to confirm
      </label>
      <input id="confirm-delete" name="confirm" autoComplete="off" className={input} aria-invalid={!!state.fields?.confirm} />
      {(state.fields?.confirm || state.error) && (
        <p className="text-sm text-danger" role="alert">
          {state.fields?.confirm ?? state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton className={btn.danger} pendingLabel="Deleting…">
          Delete account
        </SubmitButton>
        <button type="button" className="text-sm text-muted hover:text-text" onClick={() => setOpen(false)}>
          Keep it
        </button>
      </div>
    </form>
  );
}
