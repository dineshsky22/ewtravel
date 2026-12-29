// Central database for the website, iOS and Android.
// Design notes and the planned tables for later modules: docs/database-design.md
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, bigint, boolean, check, customType, date, index, inet, integer, jsonb, pgEnum, pgTable,
  primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid().primaryKey().defaultRandom();
const at = () => timestamp({ withTimezone: true });
const createdAt = () => at().notNull().defaultNow();
const updatedAt = () => at().notNull().defaultNow().$onUpdate(() => new Date());
/** Amounts are whole sen (or the currency's minor unit). Never use floats for money. */
const money = () => bigint({ mode: "number" });
const currency = () => text().notNull().default("MYR");

// ---------- People and access ----------

export const userKind = pgEnum("user_kind", ["customer", "staff"]);
export const userStatus = pgEnum("user_status", ["active", "suspended", "deleted"]);
export const clientPlatform = pgEnum("client_platform", ["web", "ios", "android"]);

export const users = pgTable("users", {
  id: id(),
  kind: userKind().notNull().default("customer"),
  email: text().notNull(),
  passwordHash: text(),
  fullName: text().notNull(),
  phone: text(),
  locale: text().notNull().default("en"),
  currency: currency(),
  status: userStatus().notNull().default("active"),
  emailVerifiedAt: at(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("users_email_key").on(sql`lower(${t.email})`),
  check("users_locale_check", sql`${t.locale} in ('en', 'ms')`),
]);

export const sessions = pgTable("sessions", {
  id: id(),
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }),
  /** SHA-256 of the token. The token itself is never stored. */
  tokenHash: text().notNull().unique(),
  platform: clientPlatform().notNull(),
  expiresAt: at().notNull(),
  lastSeenAt: at(),
  ip: inet(),
  userAgent: text(),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId)]);

export const authTokenPurpose = pgEnum("auth_token_purpose", ["password_reset", "email_verify"]);

/** One-time links sent by email. Only the hash is stored; a token works once and expires. */
export const authTokens = pgTable("auth_tokens", {
  id: id(),
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: authTokenPurpose().notNull(),
  tokenHash: text().notNull().unique(),
  expiresAt: at().notNull(),
  usedAt: at(),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId, t.purpose)]);

/** Roles and their permissions are defined in src/lib/auth/permissions.ts and synced by `npm run db:seed`. */
export const roles = pgTable("roles", {
  id: id(),
  key: text().notNull().unique(),
  name: text().notNull(),
  description: text(),
});

export const rolePermissions = pgTable("role_permissions", {
  roleId: uuid().notNull().references(() => roles.id, { onDelete: "cascade" }),
  /** For example "bookings.read" or "payments.refund". */
  permission: text().notNull(),
}, (t) => [primaryKey({ columns: [t.roleId, t.permission] })]);

export const userRoles = pgTable("user_roles", {
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: uuid().notNull().references(() => roles.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.roleId] })]);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: uuid().references(() => users.id),
  action: text().notNull(),
  entityType: text().notNull(),
  entityId: text().notNull(),
  before: jsonb(),
  after: jsonb(),
  ip: inet(),
  createdAt: createdAt(),
}, (t) => [index().on(t.entityType, t.entityId), index().on(t.createdAt)]);

// ---------- Suppliers and products ----------

export const productType = pgEnum("product_type", ["flight", "hotel", "package", "activity", "transport"]);
export const supplierConnection = pgEnum("supplier_connection", ["api", "affiliate", "manual"]);
export const productStatus = pgEnum("product_status", ["draft", "published", "archived"]);
export const bookingMode = pgEnum("booking_mode", ["book_now", "quote", "enquire"]);

export const suppliers = pgTable("suppliers", {
  id: id(),
  name: text().notNull(),
  connection: supplierConnection().notNull(),
  productTypes: productType().array().notNull(),
  contactName: text(),
  contactEmail: text(),
  contactPhone: text(),
  /** Non-secret settings only. API keys live in environment secrets. */
  settings: jsonb().notNull().default({}),
  isActive: boolean().notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Products that staff publish. Live API results (flights, hotel rates) are not stored here. */
export const products = pgTable("products", {
  id: id(),
  type: productType().notNull(),
  slug: text().notNull().unique(),
  status: productStatus().notNull().default("draft"),
  supplierId: uuid().references(() => suppliers.id),
  bookingMode: bookingMode().notNull().default("book_now"),
  priceFrom: money(),
  currency: currency(),
  /** Fields that only one product type has. Validated in code per type. */
  details: jsonb().notNull().default({}),
  imageFileId: uuid().references((): AnyPgColumn => files.id),
  /** Shown in "Featured" on the homepage, lowest position first. */
  isFeatured: boolean().notNull().default(false),
  featuredPosition: integer().notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.type, t.status),
  check("products_price_check", sql`${t.priceFrom} >= 0`),
]);

export const productTranslations = pgTable("product_translations", {
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  locale: text().notNull(),
  title: text().notNull(),
  summary: text(),
  description: text(),
}, (t) => [primaryKey({ columns: [t.productId, t.locale] })]);

// ---------- Promotions ----------

export const discountKind = pgEnum("discount_kind", ["percent", "amount"]);

/** Promotion codes customers type at checkout. `value` is a percent (1-100) or an amount in sen. */
export const promotions = pgTable("promotions", {
  id: id(),
  /** Stored in capitals; customers may type any case. */
  code: text().notNull().unique(),
  description: text().notNull(),
  kind: discountKind().notNull(),
  value: integer().notNull(),
  /** Null means every product type. */
  productType: productType(),
  minSpend: money(),
  startsOn: date().notNull(),
  endsOn: date().notNull(),
  /** Null means no limit. */
  maxUses: integer(),
  usedCount: integer().notNull().default(0),
  isActive: boolean().notNull().default(true),
  createdById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  check("promotions_value_check", sql`${t.value} > 0 and (${t.kind} = 'amount' or ${t.value} <= 100)`),
  check("promotions_uses_check", sql`${t.usedCount} >= 0 and (${t.maxUses} is null or ${t.usedCount} <= ${t.maxUses})`),
  check("promotions_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
]);

// ---------- Bookings ----------

export const bookingStatus = pgEnum("booking_status", [
  "draft", "pending", "confirmed", "completed", "cancelled", "failed",
]);
export const paymentStatus = pgEnum("payment_status", [
  "unpaid", "deposit_paid", "paid", "partially_refunded", "refunded",
]);
export const fulfilmentStatus = pgEnum("fulfilment_status", [
  "pending", "requested", "confirmed", "issued", "failed", "cancelled",
]);
export const bookingSource = pgEnum("booking_source", ["web", "ios", "android", "staff"]);

export const bookings = pgTable("bookings", {
  id: id(),
  reference: text().notNull().unique(),
  /** One per opened booking form. Stops a double click from making two bookings. */
  submissionKey: text().unique(),
  customerId: uuid().references(() => users.id),
  /** Set when staff made the booking for the customer. */
  createdByStaffId: uuid().references(() => users.id),
  source: bookingSource().notNull(),
  contactName: text().notNull(),
  contactEmail: text().notNull(),
  contactPhone: text(),
  customerNote: text(),
  // Two separate statuses: a successful payment never confirms a booking by itself.
  status: bookingStatus().notNull().default("draft"),
  paymentStatus: paymentStatus().notNull().default("unpaid"),
  currency: currency(),
  totalAmount: money().notNull(),
  depositAmount: money(),
  balanceDueOn: date(),
  /** Last time the price was rechecked with the supplier. */
  priceCheckedAt: at(),
  /** Hotel bookings paid at the hotel: nothing is taken online. */
  payAtProperty: boolean().notNull().default(false),
  /** A promotion code used on this booking. `totalAmount` is already after the discount. */
  promotionId: uuid().references(() => promotions.id),
  discountAmount: money().notNull().default(0),
  /** Corporate bookings: the organisation, the accepted quotation and the organisation's project or budget code. */
  organisationId: uuid().references((): AnyPgColumn => organisations.id),
  quotationId: uuid().references((): AnyPgColumn => quotations.id),
  projectReference: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.customerId),
  index().on(t.status, t.createdAt),
  check("bookings_amount_check",
    sql`${t.totalAmount} >= 0 and (${t.depositAmount} is null or ${t.depositAmount} between 0 and ${t.totalAmount})`),
]);

export const bookingItems = pgTable("booking_items", {
  id: id(),
  bookingId: uuid().notNull().references(() => bookings.id),
  type: productType().notNull(),
  productId: uuid().references(() => products.id),
  supplierId: uuid().references(() => suppliers.id),
  supplierReference: text(),
  /** "issued" means the ticket or voucher exists. */
  fulfilmentStatus: fulfilmentStatus().notNull().default("pending"),
  title: text().notNull(),
  startsAt: at(),
  endsAt: at(),
  quantity: integer().notNull().default(1),
  amount: money().notNull(),
  /** What the customer agreed to: fare, room, inclusions, cancellation policy. */
  snapshot: jsonb().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.bookingId),
  check("booking_items_amount_check", sql`${t.amount} >= 0 and ${t.quantity} > 0`),
]);

export const travellerType = pgEnum("traveller_type", ["adult", "child", "infant"]);

export const travellers = pgTable("travellers", {
  id: id(),
  bookingId: uuid().notNull().references(() => bookings.id, { onDelete: "cascade" }),
  fullName: text().notNull(),
  /** Flights: name parts as on the passport, and the age group the fare was priced for. */
  title: text(),
  givenNames: text(),
  surname: text(),
  type: travellerType(),
  gender: text(),
  /** The airline's e-ticket number, once the ticket is issued. */
  ticketNumber: text(),
  dateOfBirth: date(),
  nationality: text(),
  /** Encrypted in the app (AES-256-GCM) before it is saved. Never log it. */
  passportNumberEncrypted: text(),
  passportExpiresOn: date(),
  createdAt: createdAt(),
}, (t) => [index().on(t.bookingId)]);

export const caseKind = pgEnum("case_kind", ["cancellation", "change"]);
export const caseStatus = pgEnum("case_status", ["open", "in_progress", "approved", "rejected", "closed"]);

export const bookingCases = pgTable("booking_cases", {
  id: id(),
  caseNumber: text().notNull().unique(),
  bookingId: uuid().notNull().references(() => bookings.id),
  kind: caseKind().notNull(),
  status: caseStatus().notNull().default("open"),
  message: text().notNull(),
  requestedById: uuid().references(() => users.id),
  assignedToId: uuid().references(() => users.id),
  /** The answer the customer sees. */
  resolution: text(),
  closedAt: at(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.bookingId),
  index().on(t.status),
  uniqueIndex("booking_cases_one_active_key").on(t.bookingId, t.kind).where(sql`${t.status} in ('open', 'in_progress')`),
]);

// ---------- Payments ----------

export const paymentPurpose = pgEnum("payment_purpose", ["full", "deposit", "balance"]);
export const paymentState = pgEnum("payment_state", ["created", "pending", "succeeded", "failed", "expired"]);
export const refundState = pgEnum("refund_state", ["requested", "approved", "processing", "succeeded", "failed", "rejected"]);

/** Card details are never stored, only the gateway's reference. */
export const payments = pgTable("payments", {
  id: id(),
  bookingId: uuid().notNull().references(() => bookings.id),
  purpose: paymentPurpose().notNull(),
  state: paymentState().notNull().default("created"),
  amount: money().notNull(),
  currency: currency(),
  gateway: text().notNull(),
  /** card, fpx or grabpay, as the gateway reports it. */
  method: text(),
  /** The Stripe PaymentIntent, known once the customer pays. Refunds go against it. */
  gatewayReference: text(),
  /** The Stripe Checkout Session: the payment page the customer is sent to. */
  checkoutSessionId: text().unique(),
  checkoutUrl: text(),
  /** When the payment page closes. */
  expiresAt: at(),
  /** Stops a double click or retry from charging twice. */
  idempotencyKey: text().notNull().unique(),
  failureReason: text(),
  paidAt: at(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.bookingId),
  index().on(t.state, t.createdAt),
  uniqueIndex("payments_gateway_reference_key").on(t.gateway, t.gatewayReference),
  // One payment page open per booking at a time, so two tabs cannot both take money.
  uniqueIndex("payments_one_open_key").on(t.bookingId).where(sql`${t.state} in ('created', 'pending')`),
  check("payments_amount_check", sql`${t.amount} > 0`),
]);

/** Every webhook received. The unique key makes a repeated webhook harmless. */
export const paymentEvents = pgTable("payment_events", {
  id: id(),
  gateway: text().notNull(),
  eventId: text().notNull(),
  paymentId: uuid().references(() => payments.id),
  payload: jsonb().notNull(),
  processedAt: at(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("payment_events_event_key").on(t.gateway, t.eventId)]);

export const refunds = pgTable("refunds", {
  id: id(),
  paymentId: uuid().notNull().references(() => payments.id),
  caseId: uuid().references(() => bookingCases.id),
  amount: money().notNull(),
  state: refundState().notNull().default("requested"),
  /** "gateway" goes back through Stripe; "bank_transfer" was paid by staff outside Stripe. */
  method: text().notNull().default("gateway"),
  reason: text(),
  /** The Stripe refund ID, or the bank transfer reference. */
  gatewayReference: text(),
  failureReason: text(),
  approvedById: uuid().references(() => users.id),
  processedAt: at(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.paymentId),
  uniqueIndex("refunds_gateway_reference_key").on(t.gatewayReference).where(sql`${t.method} = 'gateway'`),
  check("refunds_amount_check", sql`${t.amount} > 0`),
]);

// ---------- Files ----------

/** Uploads and generated PDFs. The bytes sit in private storage, not in the database. */
export const files = pgTable("files", {
  id: id(),
  storageKey: text().notNull().unique(),
  originalName: text().notNull(),
  mimeType: text().notNull(),
  sizeBytes: bigint({ mode: "number" }).notNull(),
  entityType: text().notNull(),
  entityId: uuid().notNull(),
  uploadedById: uuid().references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index().on(t.entityType, t.entityId)]);

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (v) => Buffer.from(v),
});

/** File bytes, used only when FILE_STORAGE=database (hosts without a lasting disk, such as the demo site). */
export const storedFiles = pgTable("stored_files", {
  storageKey: text().primaryKey(),
  bytes: bytea().notNull(),
  createdAt: createdAt(),
});

// ---------- Corporate enquiries ----------

export const organisationType = pgEnum("organisation_type", ["company", "government", "ngo", "education", "other"]);
export const corporateTravelType = pgEnum("corporate_travel_type", ["domestic", "international", "group", "event", "custom"]);
export const enquiryStatus = pgEnum("enquiry_status", ["new", "in_progress", "quoted", "closed"]);
export const enquiryKind = pgEnum("enquiry_kind", ["corporate", "package"]);

/**
 * Quotation requests: from the business page (corporate) and from holiday package pages (package).
 * The organisation is kept as typed here; organisation accounts come with the corporate accounts task.
 * Documents are rows in `files` with entity_type 'enquiry_document'.
 */
export const enquiries = pgTable("enquiries", {
  id: id(),
  reference: text().notNull().unique(),
  status: enquiryStatus().notNull().default("new"),
  kind: enquiryKind().notNull().default("corporate"),
  /** The package asked about, for package enquiries. */
  productId: uuid().references(() => products.id),
  organisationName: text(),
  organisationType: organisationType(),
  contactName: text().notNull(),
  jobTitle: text(),
  email: text().notNull(),
  phone: text().notNull(),
  travelType: corporateTravelType(),
  destination: text().notNull(),
  departOn: date(),
  returnOn: date(),
  travellers: integer().notNull(),
  details: text().notNull(),
  locale: text().notNull().default("en"),
  /** Set when the person was logged in. */
  userId: uuid().references(() => users.id),
  handledById: uuid().references(() => users.id),
  staffNote: text(),
  /** Stops a double click from sending the same request twice. */
  submissionKey: uuid().notNull().unique(),
  ip: inet(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.status, t.createdAt),
  index().on(t.ip, t.createdAt),
  check("enquiries_travellers_check", sql`${t.travellers} between 1 and 9999`),
  check("enquiries_corporate_check", sql`${t.kind} <> 'corporate' or (${t.organisationName} is not null and ${t.organisationType} is not null and ${t.travelType} is not null)`),
  check("enquiries_package_check", sql`${t.kind} <> 'package' or ${t.productId} is not null`),
  check("enquiries_dates_check", sql`${t.departOn} is null or ${t.returnOn} is null or ${t.returnOn} >= ${t.departOn}`),
]);

// ---------- Corporate accounts, approvals and quotations ----------

/** What a person may do inside their organisation. One person can hold several. */
export const organisationRole = pgEnum("organisation_role", ["requester", "approver", "finance", "org_admin"]);

/** Companies, government bodies and institutions with their own accounts. Staff create them. */
export const organisations = pgTable("organisations", {
  id: id(),
  name: text().notNull(),
  type: organisationType().notNull(),
  registrationNumber: text(),
  address: text(),
  billingEmail: text(),
  phone: text(),
  isActive: boolean().notNull().default(true),
  createdById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("organisations_name_key").on(sql`lower(${t.name})`)]);

/** A customer account belongs to at most one organisation. */
export const organisationMembers = pgTable("organisation_members", {
  organisationId: uuid().notNull().references(() => organisations.id, { onDelete: "cascade" }),
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
  roles: organisationRole().array().notNull(),
  jobTitle: text(),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.organisationId, t.userId] }),
  check("organisation_members_roles_check", sql`cardinality(${t.roles}) > 0`),
]);

/** The organisation's own approval procedure: step 1 first. Each step is decided by someone with its role. */
export const approvalSteps = pgTable("approval_steps", {
  id: id(),
  organisationId: uuid().notNull().references(() => organisations.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  name: text().notNull(),
  role: organisationRole().notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("approval_steps_position_key").on(t.organisationId, t.position)]);

export const travelRequestStatus = pgEnum("travel_request_status", [
  "pending_approval", "approved", "rejected", "quoted", "booked", "cancelled",
]);

/**
 * A trip an officer asks for. The approval steps are copied in when it is sent, so changing the
 * organisation's procedure later does not change a request already on its way.
 */
export const travelRequests = pgTable("travel_requests", {
  id: id(),
  reference: text().notNull().unique(),
  organisationId: uuid().notNull().references(() => organisations.id),
  requestedById: uuid().notNull().references(() => users.id),
  status: travelRequestStatus().notNull().default("pending_approval"),
  travelType: corporateTravelType().notNull(),
  purpose: text().notNull(),
  destination: text().notNull(),
  departOn: date().notNull(),
  returnOn: date(),
  travellers: integer().notNull(),
  /** The organisation's own budget or project code, printed on the quotation and the booking. */
  projectReference: text(),
  budget: money(),
  details: text().notNull(),
  /** [{ position, name, role }] as they were when the request was sent. */
  steps: jsonb().notNull(),
  /** The next step to decide, counted from 1. Past the last step means fully approved. */
  currentStep: integer().notNull().default(1),
  submittedAt: createdAt(),
  approvedAt: at(),
  rejectedAt: at(),
  quotedAt: at(),
  bookedAt: at(),
  handledById: uuid().references(() => users.id),
  submissionKey: uuid().notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.organisationId, t.createdAt),
  index().on(t.status),
  check("travel_requests_travellers_check", sql`${t.travellers} between 1 and 9999`),
  check("travel_requests_dates_check", sql`${t.returnOn} is null or ${t.returnOn} >= ${t.departOn}`),
]);

export const approvalDecision = pgEnum("approval_decision", ["approved", "rejected"]);

/** Every decision on a request, with who made it and when. Never changed after it is written. */
export const approvals = pgTable("approvals", {
  id: id(),
  travelRequestId: uuid().notNull().references(() => travelRequests.id, { onDelete: "cascade" }),
  position: integer().notNull(),
  stepName: text().notNull(),
  decision: approvalDecision().notNull(),
  decidedById: uuid().notNull().references(() => users.id),
  comment: text(),
  decidedAt: createdAt(),
}, (t) => [uniqueIndex("approvals_step_key").on(t.travelRequestId, t.position)]);

export const quotationStatus = pgEnum("quotation_status", ["draft", "sent", "accepted", "declined", "cancelled"]);

/**
 * A priced offer for a travel request, a quotation request (enquiry) or a tender. Each change is a new row in
 * `quotation_versions`; earlier versions are kept as they were sent.
 */
export const quotations = pgTable("quotations", {
  id: id(),
  number: text().notNull().unique(),
  status: quotationStatus().notNull().default("draft"),
  organisationId: uuid().references(() => organisations.id),
  travelRequestId: uuid().references(() => travelRequests.id),
  enquiryId: uuid().references(() => enquiries.id),
  contactName: text().notNull(),
  contactEmail: text().notNull(),
  latestVersion: integer().notNull().default(0),
  acceptedVersion: integer(),
  acceptedAt: at(),
  /** A customer account when accepted online; null when staff recorded an acceptance by email or letter. */
  acceptedById: uuid().references(() => users.id),
  bookingId: uuid().references(() => bookings.id),
  createdById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.status, t.createdAt), index().on(t.travelRequestId)]);

/** `lines` is [{ description, quantity, unitAmount }] in sen. */
export const quotationVersions = pgTable("quotation_versions", {
  id: id(),
  quotationId: uuid().notNull().references(() => quotations.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  title: text().notNull(),
  lines: jsonb().notNull(),
  currency: currency(),
  totalAmount: money().notNull(),
  validUntil: date().notNull(),
  notes: text(),
  createdById: uuid().references(() => users.id),
  sentAt: at(),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("quotation_versions_version_key").on(t.quotationId, t.version),
  check("quotation_versions_amount_check", sql`${t.totalAmount} >= 0`),
]);

// ---------- RFQ and tenders ----------

export const tenderKind = pgEnum("tender_kind", ["rfq", "tender"]);
export const tenderStatus = pgEnum("tender_status", ["preparing", "submitted", "won", "lost", "withdrawn"]);

/** Requests for quotation and public tenders EW Travel answers. Documents are `files` with entity_type 'tender_document'. */
export const tenders = pgTable("tenders", {
  id: id(),
  reference: text().notNull().unique(),
  kind: tenderKind().notNull(),
  status: tenderStatus().notNull().default("preparing"),
  title: text().notNull(),
  /** The buyer's own number for the tender, as printed on their documents. */
  issuerReference: text(),
  issuer: text().notNull(),
  organisationId: uuid().references(() => organisations.id),
  closesAt: at().notNull(),
  estimatedValue: money(),
  assignedToId: uuid().references(() => users.id),
  submittedAt: at(),
  /** What happened: the award, the winning price, or why it was lost. */
  result: text(),
  decidedAt: at(),
  notes: text(),
  createdById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.status, t.closesAt)]);

// ---------- Groups and delegations ----------

/**
 * A group trip: the passenger list with rooms, and the day-by-day plan. `transfers` is
 * [{ date, time, from, to, vehicle, note }] and `itinerary` is [{ date, title, details }].
 */
export const travelGroups = pgTable("travel_groups", {
  id: id(),
  reference: text().notNull().unique(),
  name: text().notNull(),
  organisationId: uuid().references(() => organisations.id),
  bookingId: uuid().references(() => bookings.id),
  destination: text().notNull(),
  startsOn: date().notNull(),
  endsOn: date().notNull(),
  leaderName: text(),
  leaderPhone: text(),
  transfers: jsonb().notNull().default([]),
  itinerary: jsonb().notNull().default([]),
  notes: text(),
  createdById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [check("travel_groups_dates_check", sql`${t.endsOn} >= ${t.startsOn}`)]);

/** One passenger. People sharing a room have the same `room`. */
export const groupMembers = pgTable("group_members", {
  id: id(),
  groupId: uuid().notNull().references(() => travelGroups.id, { onDelete: "cascade" }),
  fullName: text().notNull(),
  /** Delegate, leader, officer, guest: whatever the organisation calls them. */
  role: text(),
  phone: text(),
  email: text(),
  room: text(),
  roomType: text(),
  notes: text(),
  position: integer().notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index().on(t.groupId, t.position)]);

// ---------- Website content ----------

export const contentKind = pgEnum("content_kind", ["banner", "destination", "offer", "reason", "testimonial", "article"]);

/** Everything staff publish on the homepage, one row per card. `kind` says which section it belongs to. */
export const contentItems = pgTable("content_items", {
  id: id(),
  kind: contentKind().notNull(),
  status: productStatus().notNull().default("draft"),
  titleEn: text().notNull(),
  /** Bahasa Malaysia is optional. English is shown when it is empty. */
  titleMs: text(),
  summaryEn: text(),
  summaryMs: text(),
  /** Articles only. Plain text; an empty line starts a new paragraph. */
  bodyEn: text(),
  bodyMs: text(),
  /** Articles only: the last part of the page address. */
  slug: text().unique(),
  imageFileId: uuid().references(() => files.id),
  linkUrl: text(),
  position: integer().notNull().default(0),
  /** Outside these times a published item is hidden. Empty means no limit. */
  publishAt: at(),
  expiresAt: at(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.kind, t.status, t.position),
  check("content_items_dates_check", sql`${t.publishAt} is null or ${t.expiresAt} is null or ${t.expiresAt} > ${t.publishAt}`),
  check("content_items_article_slug_check", sql`${t.kind} <> 'article' or ${t.slug} is not null`),
]);

/** Single values staff can change: homepage texts, social links, SEO and analytics. Defaults live in src/lib/content/settings.ts. */
export const siteSettings = pgTable("site_settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedById: uuid().references(() => users.id),
  updatedAt: updatedAt(),
});

// ---------- SOS numbers ----------

export const sosService = pgEnum("sos_service", ["general", "police", "ambulance", "fire", "tourist_police", "other"]);

/** One row per country on the SOS page, with its safety notes. Names come from the ISO code. */
export const sosCountries = pgTable("sos_countries", {
  code: text().primaryKey(),
  safetyInfo: text().notNull().default(""),
  safetyInfoMs: text().notNull().default(""),
  isPublished: boolean().notNull().default(false),
  updatedById: uuid().references(() => users.id),
  updatedAt: updatedAt(),
}, (t) => [check("sos_countries_code_check", sql`${t.code} ~ '^[A-Z]{2}$'`)]);

/** A number is shown to the public only when published, and it can only be published with its official source and the day it was checked. */
export const emergencyContacts = pgTable("emergency_contacts", {
  id: id(),
  countryCode: text().notNull().references(() => sosCountries.code, { onDelete: "cascade" }),
  service: sosService().notNull(),
  label: text().notNull(),
  number: text().notNull(),
  note: text(),
  sourceName: text(),
  sourceUrl: text(),
  verifiedOn: date(),
  isPublished: boolean().notNull().default(false),
  sortOrder: integer().notNull().default(0),
  updatedById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.countryCode, t.sortOrder),
  check("emergency_contacts_verified_check", sql`not ${t.isPublished} or (${t.sourceName} is not null and ${t.sourceUrl} is not null and ${t.verifiedOn} is not null)`),
]);

/** Malaysian embassies and consulates in each country. Same publishing rule as emergency numbers. */
export const embassies = pgTable("embassies", {
  id: id(),
  countryCode: text().notNull().references(() => sosCountries.code, { onDelete: "cascade" }),
  name: text().notNull(),
  city: text().notNull(),
  address: text(),
  phone: text(),
  emergencyPhone: text(),
  email: text(),
  website: text(),
  sourceName: text(),
  sourceUrl: text(),
  verifiedOn: date(),
  isPublished: boolean().notNull().default(false),
  updatedById: uuid().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index().on(t.countryCode),
  check("embassies_verified_check", sql`not ${t.isPublished} or (${t.sourceName} is not null and ${t.sourceUrl} is not null and ${t.verifiedOn} is not null)`),
]);

// ---------- AI travel assistant ----------

/** One row per question, to limit how often one address can ask. Conversations themselves are not stored. */
export const assistantRequests = pgTable("assistant_requests", {
  id: id(),
  ip: inet(),
  userId: uuid().references(() => users.id),
  provider: text().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.ip, t.createdAt)]);
