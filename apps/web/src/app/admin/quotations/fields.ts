import type { FieldSpec } from "@/components/action-form";

export function versionFields(v: { title: string; lines: string; validUntil: string; notes: string }): FieldSpec[] {
  return [
    { name: "title", label: "Title", value: v.title, wide: true },
    { name: "lines", label: "Lines", kind: "textarea", rows: 8, value: v.lines, hint: "One per line: description | quantity | unit price in RM. For example: Return flights KUL-NRT, economy | 12 | 2450.00" },
    { name: "validUntil", label: "Price valid until", kind: "date", value: v.validUntil },
    { name: "notes", label: "Notes and terms (printed on the PDF)", kind: "textarea", rows: 4, value: v.notes },
  ];
}
