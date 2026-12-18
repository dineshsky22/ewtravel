"use client";
import { useActionState } from "react";
import { addStaff } from "@/app/admin/actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function AddStaffForm({ roles }: { roles: { id: string; name: string; description: string }[] }) {
  const [state, action] = useActionState(addStaff, undefined);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6" noValidate>
      <FormMessage error={state?.message} />
      <Field label="Full name" name="fullName" required maxLength={120} defaultValue={state?.values?.fullName} error={state?.errors?.fullName} />
      <Field label="Work email" name="email" type="email" required defaultValue={state?.values?.email} error={state?.errors?.email} />
      {roles.length ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-slate-800">Roles</legend>
          {roles.map((r) => (
            <label key={r.id} className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="roleId" value={r.id} className="mt-1" />
              <span><span className="font-medium">{r.name}</span> <span className="text-slate-500">{r.description}</span></span>
            </label>
          ))}
        </fieldset>
      ) : <p className="text-sm text-slate-500">You cannot give roles. An admin can add them later.</p>}
      <div><SubmitButton pendingText="Adding…">Add and send invite</SubmitButton></div>
    </form>
  );
}
