// Choices on the corporate quotation request form. Plain module: used by the form, the server and the admin.

export const ORGANISATION_TYPES = [
  ["company", "Company"],
  ["government", "Government agency"],
  ["ngo", "Non-profit or association"],
  ["education", "School or university"],
  ["other", "Other"],
] as const;

export const TRAVEL_TYPES = [
  ["domestic", "Domestic business travel"],
  ["international", "International business travel"],
  ["group", "Group or delegation travel"],
  ["event", "Event, conference or incentive trip"],
  ["custom", "Something else"],
] as const;

export const ENQUIRY_STATUSES = [
  ["new", "New"],
  ["in_progress", "In progress"],
  ["quoted", "Quotation sent"],
  ["closed", "Closed"],
] as const;

export type OrganisationType = (typeof ORGANISATION_TYPES)[number][0];
export type TravelType = (typeof TRAVEL_TYPES)[number][0];
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number][0];

export function labelOf(list: readonly (readonly [string, string])[], value: string): string {
  return list.find(([v]) => v === value)?.[1] ?? value;
}

export function isOneOf<T extends string>(list: readonly (readonly [T, string])[], value: unknown): value is T {
  return list.some(([v]) => v === value);
}

// ---------- Organisation accounts, approvals, quotations, tenders and groups ----------

export const ORGANISATION_ROLES = [
  ["requester", "Requesting officer"],
  ["approver", "Approving officer"],
  ["finance", "Finance officer"],
  ["org_admin", "Organisation admin"],
] as const;

/** Roles that can decide an approval step. */
export const STEP_ROLES = ORGANISATION_ROLES.filter(([k]) => k === "approver" || k === "finance");

export const TRAVEL_REQUEST_STATUSES = [
  ["pending_approval", "Waiting for approval"],
  ["approved", "Approved, waiting for quotation"],
  ["rejected", "Not approved"],
  ["quoted", "Quotation sent"],
  ["booked", "Booked"],
  ["cancelled", "Cancelled"],
] as const;

export const QUOTATION_STATUSES = [
  ["draft", "Draft"],
  ["sent", "Sent"],
  ["accepted", "Accepted"],
  ["declined", "Declined"],
  ["cancelled", "Cancelled"],
] as const;

export const TENDER_KINDS = [["rfq", "Request for quotation (RFQ)"], ["tender", "Tender"]] as const;
export const TENDER_STATUSES = [
  ["preparing", "Preparing"],
  ["submitted", "Submitted"],
  ["won", "Won"],
  ["lost", "Lost"],
  ["withdrawn", "Withdrawn"],
] as const;

export type OrganisationRole = (typeof ORGANISATION_ROLES)[number][0];
export type TravelRequestStatus = (typeof TRAVEL_REQUEST_STATUSES)[number][0];
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number][0];
export type TenderStatus = (typeof TENDER_STATUSES)[number][0];
export type TenderKind = (typeof TENDER_KINDS)[number][0];

export type Step = { position: number; name: string; role: OrganisationRole };
export type QuotationLine = { description: string; quantity: number; unitAmount: number };
export type Transfer = { date: string; time: string; from: string; to: string; vehicle: string; note: string };
export type ItineraryDay = { date: string; title: string; details: string };
