"use client";

import { useActionState, useState, useTransition } from "react";
import { revealIdNumber, updateRenter } from "@/app/actions/contracts";
import { FormError, FormSuccess, SubmitButton } from "@/components/form";
import { RenterFields } from "../../contracts/renter-fields";

type Defaults = Partial<Record<"fullName" | "phone" | "dateOfBirth" | "idIssuedDate" | "permanentAddress" | "email" | "notes", string | null>>;

export function RenterEditForm({
  renterId,
  defaults,
  idNumberMasked,
  canStoreIdNumber,
}: {
  renterId: string;
  defaults: Defaults;
  idNumberMasked: string | null;
  canStoreIdNumber: boolean;
}) {
  const [state, action, pending] = useActionState(updateRenter.bind(null, renterId), null);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <RenterFields
        values={state?.values}
        errors={state?.fieldErrors}
        defaults={defaults}
        idNumberMasked={idNumberMasked}
        canStoreIdNumber={canStoreIdNumber}
        showNotes
      />
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Lưu thông tin
        </SubmitButton>
      </div>
    </form>
  );
}

/** Masked by default; the full number is fetched (and audited) only on request. */
export function IdNumberReveal({ renterId, masked }: { renterId: string; masked: string }) {
  const [shown, setShown] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="tabular-nums">{shown ?? masked}</span>
      {shown ? (
        <button type="button" onClick={() => setShown(null)} className="text-sm text-zinc-500 hover:underline">
          Ẩn
        </button>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await revealIdNumber(renterId);
              setError(res.error ?? null);
              setShown(res.idNumber ?? null);
            })
          }
          className="text-sm text-emerald-700 hover:underline disabled:opacity-50"
        >
          {pending ? "Đang mở…" : "Xem đầy đủ"}
        </button>
      )}
      {error ? <span className="text-sm text-red-700">{error}</span> : null}
    </span>
  );
}
