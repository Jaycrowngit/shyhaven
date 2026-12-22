'use client';

import { useActionState, useEffect, useRef } from 'react';
import { requestMaintenanceAction } from '@/app/actions/tenant';
import { MAINTENANCE_CATEGORY_LABEL, MAINTENANCE_URGENCY_UI } from '@/lib/format';
import { initialFormState } from '@/lib/form-state';
import { MAINTENANCE_CATEGORIES, MAINTENANCE_URGENCIES } from '@/lib/types';
import { SubmitButton } from '../submit-button';
import { Alert, btn, input } from '../ui';

const chip =
  'flex cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface px-3 py-2.5 text-center text-sm font-medium transition-colors hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:text-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30';

/** Report a problem with the home: what needs fixing, how urgent, and the details. Goes to the SkyHaven team. */
export function MaintenanceForm({ homes }: { homes: { bookingId: string; title: string }[] }) {
  const [state, action] = useActionState(requestMaintenanceAction, initialFormState);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-5" noValidate>
      {state.success && <Alert tone="verified">{state.success}</Alert>}
      {state.error && <Alert tone="danger">{state.error}</Alert>}

      {homes.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="m-home" className="text-sm font-semibold">
            Which home?
          </label>
          <select id="m-home" name="bookingId" className={input} defaultValue={homes[0]?.bookingId}>
            {homes.map((h) => (
              <option key={h.bookingId} value={h.bookingId}>
                {h.title}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <input type="hidden" name="bookingId" value={homes[0]?.bookingId ?? ''} />
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">What needs fixing?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MAINTENANCE_CATEGORIES.map((c) => (
            <label key={c} className={chip}>
              <input type="radio" name="category" value={c} className="sr-only" required />
              {MAINTENANCE_CATEGORY_LABEL[c]}
            </label>
          ))}
        </div>
        {state.fields?.category && <p className="text-sm text-danger">{state.fields.category}</p>}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">How urgent is it?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MAINTENANCE_URGENCIES.map((u) => (
            <label key={u} className={`${chip} flex-col items-start text-left`}>
              <input type="radio" name="urgency" value={u} defaultChecked={u === 'routine'} className="sr-only" />
              <span className="font-semibold">{MAINTENANCE_URGENCY_UI[u].label}</span>
              <span className="text-xs font-normal text-muted">{MAINTENANCE_URGENCY_UI[u].hint}</span>
            </label>
          ))}
        </div>
        {state.fields?.urgency && <p className="text-sm text-danger">{state.fields.urgency}</p>}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="m-details" className="text-sm font-semibold">
          Tell us what’s wrong
        </label>
        <textarea
          id="m-details"
          name="details"
          rows={4}
          maxLength={2000}
          placeholder="For example: the kitchen tap drips all the time, and water collects under the sink."
          className={input}
          aria-invalid={!!state.fields?.details}
          aria-describedby={state.fields?.details ? 'm-details-error' : undefined}
        />
        {state.fields?.details && (
          <p id="m-details-error" className="text-sm text-danger">
            {state.fields.details}
          </p>
        )}
      </div>

      <SubmitButton className={`${btn.primary} self-start`} pendingLabel="Sending…">
        Send request
      </SubmitButton>
    </form>
  );
}
