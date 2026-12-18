"use client";
import { useActionState } from "react";
import { changeRoles, changeStatus } from "@/app/admin/actions";
import { FormMessage, SubmitButton } from "@/components/form";

export function StatusForm({ userId, status }: { userId: string; status: string }) {
  const [state, action] = useActionState(changeStatus, undefined);
  const suspend = status === "active";
  return (
    <form action={action} className="flex flex-col items-start gap-2"
      onSubmit={(e) => { if (suspend && !confirm("Suspend this account? The person is signed out at once.")) e.preventDefault(); }}>
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={suspend ? "suspended" : "active"} />
      <SubmitButton pendingText="Saving…">{suspend ? "Suspend account" : "Reactivate account"}</SubmitButton>
    </form>
  );
}

export function RolesForm({ userId, roles, assigned, canEdit }: {
  userId: string;
  roles: { id: string; name: string; description: string; editable: boolean }[];
  assigned: string[];
  canEdit: boolean;
}) {
  const [state, action] = useActionState(changeRoles, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="userId" value={userId} />
      <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4">
        {roles.map((r) => (
          <label key={r.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="roleId" value={r.id} defaultChecked={assigned.includes(r.id)} disabled={!r.editable} className="mt-1" />
            {/* A disabled box is not submitted, so a role the editor cannot manage is sent separately to keep it. */}
            {!r.editable && assigned.includes(r.id) ? <input type="hidden" name="roleId" value={r.id} /> : null}
            <span><span className="font-medium">{r.name}</span> <span className="text-slate-500">{r.description}</span></span>
          </label>
        ))}
      </div>
      {canEdit ? <div><SubmitButton pendingText="Saving…">Save roles</SubmitButton></div> : null}
    </form>
  );
}
