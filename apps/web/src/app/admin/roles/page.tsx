import { listRoles } from "@/lib/auth/admin";
import { requireStaff } from "@/lib/auth/current";
import { PERMISSIONS, isPermission } from "@/lib/auth/permissions";

export default async function RolesPage() {
  await requireStaff();
  const roles = await listRoles();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Roles</h1>
        <p className="text-slate-600">Roles are set in the code, so every change goes through review. Give roles to people on their staff page.</p>
      </div>
      {roles.map((r) => (
        <section key={r.id} className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">{r.name}</h2>
          <p className="mb-3 text-sm text-slate-600">{r.description}</p>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {r.permissions.map((p) => <li key={p}>{isPermission(p) ? PERMISSIONS[p] : p}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
