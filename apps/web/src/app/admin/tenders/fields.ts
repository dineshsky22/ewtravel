import type { FieldSpec } from "@/components/action-form";
import { TENDER_KINDS } from "@/lib/corporate/labels";

type Tender = { reference: string; kind: string; title: string; issuer: string; issuerReference: string | null; organisationId: string | null; closesAt: Date; estimatedValue: number | null; assignedToId: string | null; notes: string | null };
const part = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("en-CA", { timeZone: "Asia/Kuala_Lumpur", hourCycle: "h23", ...o });

export function tenderFields(t: Tender | null, organisations: (readonly [string, string])[], staff: (readonly [string, string])[]): FieldSpec[] {
  return [
    { name: "reference", label: "", kind: "hidden", value: t?.reference ?? "" },
    { name: "kind", label: "Kind", kind: "select", options: TENDER_KINDS, value: t?.kind ?? "rfq" },
    { name: "title", label: "Title", value: t?.title ?? "" },
    { name: "issuer", label: "Issued by", value: t?.issuer ?? "", placeholder: "Ministry, agency or company" },
    { name: "issuerReference", label: "Their reference (optional)", value: t?.issuerReference ?? "" },
    { name: "organisationId", label: "Organisation account (optional)", kind: "select", options: [["", "None"], ...organisations], value: t?.organisationId ?? "" },
    { name: "assignedToId", label: "Assigned to", kind: "select", options: [["", "Nobody yet"], ...staff], value: t?.assignedToId ?? "" },
    { name: "closesOn", label: "Closing date", kind: "date", value: t ? part(t.closesAt, { year: "numeric", month: "2-digit", day: "2-digit" }) : "" },
    { name: "closesTime", label: "Closing time (Malaysia)", kind: "time", value: t ? part(t.closesAt, { hour: "2-digit", minute: "2-digit" }) : "12:00" },
    { name: "estimatedValue", label: "Estimated value in RM (optional)", value: t?.estimatedValue !== null && t?.estimatedValue !== undefined ? (t.estimatedValue / 100).toFixed(2) : "" },
    { name: "notes", label: "Notes", kind: "textarea", rows: 3, value: t?.notes ?? "" },
  ];
}
