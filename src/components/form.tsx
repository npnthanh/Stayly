import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

/*
 * Ids come from useId(), not the field name: Next keeps recently visited pages in the
 * DOM (hidden) to restore their state, so two pages may hold a field with the same name.
 */

const control =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 text-base text-zinc-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 aria-invalid:border-red-500 disabled:bg-zinc-50 disabled:text-zinc-500";

type Common = { label: string; name: string; error?: string; hint?: ReactNode; className?: string };

function Wrapper({ label, id, error, hint, className, children }: Omit<Common, "name"> & { id: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="text-sm font-medium text-zinc-800">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-sm text-zinc-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  return [error ? `${id}-error` : null, hint && !error ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
}

/** Labeled input with its error message, wired up for screen readers. */
export function Field({
  label,
  name,
  error,
  hint,
  className,
  ...input
}: Common & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  return (
    <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} h-11`}
        {...input}
      />
    </Wrapper>
  );
}

export function SelectField({
  label,
  name,
  error,
  hint,
  className,
  children,
  ...select
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
      <select
        // React applies a select's defaultValue only when it mounts, but forms reset to
        // the default after every action. Remount when the default changes (e.g. to the
        // value just submitted) so a reset never jumps back to a stale option.
        key={String(select.defaultValue ?? "")}
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} h-11`}
        {...select}
      >
        {children}
      </select>
    </Wrapper>
  );
}

export function TextareaField({
  label,
  name,
  error,
  hint,
  className,
  ...textarea
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
      <textarea
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} py-2`}
        {...textarea}
      />
    </Wrapper>
  );
}

export function CheckboxField({
  label,
  name,
  hint,
  ...input
}: { label: string; name: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex items-start gap-3 text-sm">
      <input
        id={id}
        name={name}
        type="checkbox"
        className="mt-0.5 size-4 rounded border-zinc-300 accent-emerald-700"
        {...input}
      />
      <span>
        <span className="font-medium text-zinc-800">{label}</span>
        {hint ? <span className="block text-zinc-500">{hint}</span> : null}
      </span>
    </label>
  );
}

export function SubmitButton({
  pending,
  children,
  pendingText,
  variant = "primary",
}: {
  pending: boolean;
  children: ReactNode;
  pendingText: string;
  variant?: "primary" | "danger";
}) {
  const colors =
    variant === "danger" ? "bg-red-600 hover:bg-red-700 text-white" : "bg-emerald-700 hover:bg-emerald-800 text-white";
  return (
    <button
      type="submit"
      disabled={pending}
      className={`h-11 rounded-lg px-4 font-medium transition disabled:cursor-wait disabled:opacity-70 ${colors}`}
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
      {message}
    </p>
  );
}
