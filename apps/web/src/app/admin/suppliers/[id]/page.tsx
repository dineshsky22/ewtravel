import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { CONNECTIONS, getSupplier, PRODUCT_TYPES } from "@/lib/suppliers/admin";
import { saveSupplierAction } from "../actions";

/** /admin/suppliers/new adds a supplier; /admin/suppliers/<id> edits one. */
export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("suppliers.manage");
  const { id } = await params;
  const s = id === "new" ? null : await getSupplier(id);
  if (!s && id !== "new") notFound();
  const settings = (s?.settings ?? {}) as { adapter?: string; notes?: string };
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link href="/admin/suppliers" className="text-sm text-sky-800 underline">Back to suppliers</Link>
        <h1 className="mt-2 text-2xl font-semibold">{s ? s.name : "New supplier"}</h1>
      </div>
      <ActionForm action={saveSupplierAction} submit={s ? "Save" : "Add supplier"} columns={2} fields={[
        { name: "id", label: "", kind: "hidden", value: s?.id ?? "" },
        { name: "name", label: "Name", value: s?.name ?? "" },
        { name: "connection", label: "Connection", kind: "select", options: CONNECTIONS, value: s?.connection ?? "manual" },
        { name: "productTypes", label: "Supplies", kind: "checkboxes", options: PRODUCT_TYPES, value: s?.productTypes.join(",") ?? "" },
        { name: "contactName", label: "Contact person (optional)", value: s?.contactName ?? "" },
        { name: "contactEmail", label: "Contact email (optional)", kind: "email", value: s?.contactEmail ?? "" },
        { name: "contactPhone", label: "Contact phone (optional)", value: s?.contactPhone ?? "" },
        { name: "adapter", label: "Adapter (online suppliers only)", value: settings.adapter ?? "", hint: "The connection built for this supplier, for example \"test\". Its API key goes in the server settings." },
        { name: "notes", label: "Notes: terms, commission, how to book", kind: "textarea", rows: 4, value: settings.notes ?? "" },
        { name: "isActive", label: "Active: its products can be booked", kind: "checkbox", value: !s || s.isActive ? "on" : "" },
      ]} />
    </div>
  );
}
