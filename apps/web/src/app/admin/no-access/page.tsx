import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";

export default async function NoAccess() {
  await requireStaff();
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl font-semibold">You do not have access to that page</h1>
      <p className="text-slate-600">Ask an admin to give you the role you need.</p>
      <Link href="/admin" className="text-sky-800 underline">Back to the dashboard</Link>
    </div>
  );
}
