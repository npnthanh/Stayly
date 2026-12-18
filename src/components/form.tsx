import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { CustomDatePicker } from "./custom-date-picker";
import { CustomSelect } from "./custom-select";

/*
 * Ids come from useId(), not the field name: Next keeps recently visited pages in the
 * DOM (hidden) to restore their state, so two pages may hold a field with the same name.
 */

const control =
  "w-full rounded-xl border border-[#DDD6F3] bg-white px-3.5 text-base text-[#1E1B3A] placeholder:text-[#8E87AA] outline-none transition-colors hover:border-[#8DB9FD] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/15 disabled:bg-[#F5F2FC] disabled:text-[#6C668A] sm:text-sm";

type Common = { label: string; name: string; error?: string; hint?: ReactNode; className?: string };

function Wrapper({
  label,
  id,
  error,
  hint,
  className,
  children,
}: Omit<Common, "name"> & { id: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className="text-sm font-medium text-[#2B244D]">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-[#6C668A]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-red-600">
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
  ref,
  ...input
}: Common & InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const id = useId();
  if (input.type === "date") {
    const controlled = input.value !== undefined;
    return (
      <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
        <CustomDatePicker
          key={controlled ? undefined : String(input.defaultValue ?? "")}
          id={id}
          name={name}
          value={controlled ? String(input.value ?? "") : undefined}
          defaultValue={input.defaultValue != null ? String(input.defaultValue) : ""}
          min={input.min != null ? String(input.min) : undefined}
          max={input.max != null ? String(input.max) : undefined}
          disabled={input.disabled}
          required={input.required}
          placeholder={input.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          onChange={input.onChange}
        />
      </Wrapper>
    );
  }
  return (
    <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
      <input
        ref={ref}
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} h-11 sm:h-10`}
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
  const controlled = select.value !== undefined;
  return (
    <Wrapper label={label} id={id} error={error} hint={hint} className={className}>
      <CustomSelect
        key={controlled ? undefined : String(select.defaultValue ?? "")}
        id={id}
        name={name}
        value={controlled ? String(select.value ?? "") : undefined}
        defaultValue={select.defaultValue != null ? String(select.defaultValue) : undefined}
        disabled={select.disabled}
        required={select.required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        onChange={select.onChange}
      >
        {children}
      </CustomSelect>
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
        className={`${control} py-2.5`}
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
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm">
      <input
        id={id}
        name={name}
        type="checkbox"
        className="mt-0.5 size-4 rounded border-[#CFC5EA] accent-[#2B244D]"
        {...input}
      />
      <span>
        <span className="font-medium text-[#1E1B3A]">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-[#6C668A]">{hint}</span> : null}
      </span>
    </label>
  );
}

export function SubmitButton({
  pending,
  children,
  pendingText,
  variant = "primary",
  className,
}: {
  pending: boolean;
  children: ReactNode;
  pendingText: string;
  variant?: "primary" | "danger" | "secondary" | "peach";
  className?: string;
}) {
  const colors =
    variant === "danger"
      ? "bg-red-600 text-white shadow-[0_1px_2px_rgba(220,38,38,0.18)] hover:bg-red-700 hover:-translate-y-px hover:shadow-[0_6px_16px_-6px_rgba(220,38,38,0.5)] active:translate-y-0 active:scale-[0.98]"
      : variant === "peach"
        ? "border border-[#F5B69E] bg-[#FDE6DC] text-[#8A3617] hover:bg-[#F5B69E] hover:text-[#1E1B3A] hover:-translate-y-px hover:shadow-[0_5px_14px_-6px_rgba(232,155,126,0.65)] active:translate-y-0 active:scale-[0.98]"
        : variant === "secondary"
          ? "border border-[#D8CEF2] bg-white text-[#2B244D] hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:-translate-y-px hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]"
          : "bg-[#2B244D] text-white shadow-[0_1px_2px_rgba(30,27,58,0.14)] hover:bg-[#1E173B] hover:-translate-y-px hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98]";
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-all duration-150 disabled:cursor-wait disabled:opacity-60 sm:h-10 ${colors} ${className ?? ""}`}
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm text-red-800">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-sm text-emerald-900">
      {message}
    </p>
  );
}
