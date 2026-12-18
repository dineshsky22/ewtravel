import { count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookings, users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";

export default async function AdminHome() {
  const user = await requireStaff();
  const db = getDb();
  const [[customers], [staff], [allBookings]] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.kind, "customer")),
    db.select({ n: count() }).from(users).where(eq(users.kind, "staff")),
    db.select({ n: count() }).from(bookings),
  ]);
  const tiles = [
    { label: "Customers", value: customers?.n ?? 0 },
    { label: "Staff", value: staff?.n ?? 0 },
    { label: "Bookings", value: allBookings?.n ?? 0 },
  ];
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Hello, {user.fullName}</h1>
        <p className="text-slate-600">Your roles: {user.roles.join(", ") || "none"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">{t.label}</p>
            <p className="text-3xl font-semibold tabular-nums">{t.value}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-slate-500">Bookings, payments, products and content pages are added with their own tasks.</p>
    </div>
  );
}
