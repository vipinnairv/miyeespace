"use client";

import { useActionState, useTransition, type FormEvent } from "react";

/**
 * useActionState for a form, without React 19's automatic form reset.
 * Passing an action via <form action> clears every field once it finishes,
 * even when it returned an error, which wipes what the user typed. Submitting
 * through onSubmit keeps the fields; forms reset themselves after success.
 */
export function useFormAction<S>(fn: (prev: S, formData: FormData) => Promise<S>, initial: S) {
  const [state, dispatch, pending] = useActionState<S, FormData>(
    fn as (prev: Awaited<S>, formData: FormData) => Promise<S>,
    initial as Awaited<S>,
  );
  const [, startTransition] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Include the clicked button (e.g. name="decision" value="decline").
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };
  return [state, onSubmit, pending] as const;
}
