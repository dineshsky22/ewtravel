import { randomInt } from "node:crypto";

// No 0/O or 1/I/L, so a reference can be read out on the phone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const code = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const newBookingReference = () => `EW-${code(8)}`;
export const newCaseNumber = () => `CN-${code(8)}`;
/** Corporate quotation requests. */
export const newEnquiryReference = () => `QR-${code(8)}`;
/** Corporate travel requests, quotations, tenders and group trips. */
export const newTravelRequestReference = () => `TR-${code(8)}`;
export const newQuotationNumber = () => `QT-${code(8)}`;
export const newTenderReference = () => `TD-${code(8)}`;
export const newGroupReference = () => `GP-${code(8)}`;
