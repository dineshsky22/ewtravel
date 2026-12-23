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
