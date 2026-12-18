import Link from "next/link";
import { listRoles, manageableRoleIds } from "@/lib/auth/admin";
import { requireStaff } from "@/lib/auth/current";
import { AddStaffForm } from "./form";

export default async function NewStaffPage() {
  const actor = await requireStaff("staff.manage");
  const allowed = actor.permissions.has("roles.assign") ? await manageableRoleIds(actor) : new Set<string>();
  const roles = (await listRoles()).filter((r) => allowed.has(r.id));
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div>
        <Link href="/admin/users?kind=staff" className="text-sm text-sky-800 underline">Back to staff</Link>
        <h1 className="mt-2 text-2xl font-semibold">Add staff</h1>
        <p className="text-slate-600">We email the person a link to set their own password. The link works for 3 days.</p>
      </div>
      <AddStaffForm roles={roles.map((r) => ({ id: r.id, name: r.name, description: r.description ?? "" }))} />
    </div>
  );
}
