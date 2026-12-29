import type { FieldSpec } from "@/components/action-form";
import { ORGANISATION_TYPES } from "@/lib/corporate/labels";

type Org = { id: string; name: string; type: string; registrationNumber: string | null; address: string | null; billingEmail: string | null; phone: string | null; isActive: boolean };

export function organisationFields(o: Org | null): FieldSpec[] {
  return [
    { name: "id", label: "", kind: "hidden", value: o?.id ?? "" },
    { name: "name", label: "Name", value: o?.name },
    { name: "type", label: "Type", kind: "select", options: ORGANISATION_TYPES, value: o?.type ?? "company" },
    { name: "registrationNumber", label: "Registration number (optional)", value: o?.registrationNumber ?? "" },
    { name: "phone", label: "Phone (optional)", value: o?.phone ?? "" },
    { name: "billingEmail", label: "Billing email (optional)", kind: "email", value: o?.billingEmail ?? "" },
    ...(o ? [{ name: "isActive", label: "Status", kind: "select", options: [["true", "Active"], ["false", "Stopped: its people cannot send requests"]], value: String(o.isActive) } as FieldSpec] : []),
    { name: "address", label: "Address (optional)", kind: "textarea", rows: 2, value: o?.address ?? "" },
  ];
}
