// Organisation accounts: their people and roles, their approval procedure, and the travel requests that go through it.
// Staff manage organisations in the admin; the organisation's own people use /account/organisation.
import "server-only";
import { and, asc, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  approvalSteps, approvals, organisationMembers, organisations, quotations, quotationVersions, travelRequests, users,
} from "@/db/schema";
import { audit } from "@/lib/audit";
import { inviteCustomer, type AuthUser } from "@/lib/auth/service";
import { newTravelRequestReference } from "@/lib/bookings/reference";
import { sendMail, siteUrl } from "@/lib/mailer";
import { formatMoney, parseMoney } from "@/lib/money";
import type { RequestInfo } from "@/lib/request-info";
import { todayMY } from "@/lib/search";
import { checkEmail, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";
import {
  ORGANISATION_ROLES, ORGANISATION_TYPES, STEP_ROLES, TRAVEL_REQUEST_STATUSES, TRAVEL_TYPES, isOneOf, labelOf,
  type OrganisationRole, type OrganisationType, type Step, type TravelRequestStatus, type TravelType,
} from "./labels";

export type Result = { ok: true } | { ok: false; error: string };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_STEPS = 5;

async function mail(message: Parameters<typeof sendMail>[0]) {
  try {
    await sendMail(message);
  } catch (error) {
    console.error(`[mail] Could not send "${message.subject}":`, error instanceof Error ? error.message : error);
  }
}

const emailIs = (email: string) => sql`lower(${users.email}) = ${email.toLowerCase()}`;

// ---------- Organisations (staff) ----------

export type OrganisationInput = {
  name: string; type: OrganisationType; registrationNumber: string | null; address: string | null;
  billingEmail: string | null; phone: string | null; isActive: boolean;
};

export function readOrganisationForm(form: FormData) {
  const errors: FieldErrors = {};
  const name = text(form.get("name")).replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 200) errors.name = "Enter the organisation's name, up to 200 characters.";
  const type = text(form.get("type"));
  if (!isOneOf(ORGANISATION_TYPES, type)) errors.type = "Choose the type of organisation.";
  const registrationNumber = text(form.get("registrationNumber")).slice(0, 60) || null;
  const address = text(form.get("address")).slice(0, 500) || null;
  const billing = text(form.get("billingEmail"));
  const billingEmail = billing ? checkEmail(billing, errors, "billingEmail") : null;
  const phone = checkPhone(form.get("phone"), errors);
  const isActive = form.get("isActive") !== "false";
  const values = { name, type, registrationNumber: registrationNumber ?? "", address: address ?? "", billingEmail: billing, phone: text(form.get("phone")) };
  return { errors, values, input: { name, type: type as OrganisationType, registrationNumber, address, billingEmail, phone, isActive } satisfies OrganisationInput };
}

export async function listOrganisations() {
  const db = getDb();
  const members = db.select({ organisationId: organisationMembers.organisationId, n: count().as("n") }).from(organisationMembers).groupBy(organisationMembers.organisationId).as("m");
  const requests = db.select({ organisationId: travelRequests.organisationId, n: count().as("r") }).from(travelRequests).groupBy(travelRequests.organisationId).as("r");
  return db.select({ organisation: organisations, members: members.n, requests: requests.n }).from(organisations)
    .leftJoin(members, eq(members.organisationId, organisations.id)).leftJoin(requests, eq(requests.organisationId, organisations.id))
    .orderBy(asc(organisations.name));
}

export async function organisationChoices() {
  const rows = await getDb().select({ id: organisations.id, name: organisations.name }).from(organisations).where(eq(organisations.isActive, true)).orderBy(asc(organisations.name));
  return rows.map((r) => [r.id, r.name] as const);
}

export async function getOrganisation(id: string) {
  if (!isUuid(id)) return null;
  const db = getDb();
  const [organisation] = await db.select().from(organisations).where(eq(organisations.id, id));
  if (!organisation) return null;
  const [members, steps] = await Promise.all([
    db.select({ userId: users.id, fullName: users.fullName, email: users.email, status: users.status, roles: organisationMembers.roles, jobTitle: organisationMembers.jobTitle, hasPassword: sql<boolean>`${users.passwordHash} is not null` })
      .from(organisationMembers).innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(eq(organisationMembers.organisationId, id)).orderBy(asc(users.fullName)),
    db.select().from(approvalSteps).where(eq(approvalSteps.organisationId, id)).orderBy(asc(approvalSteps.position)),
  ]);
  return { ...organisation, members, steps };
}

export async function saveOrganisation(id: string | null, input: OrganisationInput, actorId: string, ip: string | null): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const db = getDb();
  const [same] = await db.select({ id: organisations.id }).from(organisations).where(sql`lower(${organisations.name}) = ${input.name.toLowerCase()}`);
  if (same && same.id !== id) return { ok: false, error: "Another organisation already has this name." };
  if (!id) {
    const [row] = await db.insert(organisations).values({ ...input, createdById: actorId }).returning({ id: organisations.id });
    await audit({ actorId, action: "organisation.create", entityType: "organisation", entityId: row!.id, after: input, ip });
    return { ok: true, id: row!.id };
  }
  const [before] = await db.select().from(organisations).where(eq(organisations.id, id));
  if (!before) return { ok: false, error: "This organisation no longer exists." };
  await db.update(organisations).set(input).where(eq(organisations.id, id));
  await audit({ actorId, action: "organisation.update", entityType: "organisation", entityId: id, before, after: input, ip });
  return { ok: true, id };
}

export function readRoles(form: FormData, errors: FieldErrors): OrganisationRole[] {
  const roles = form.getAll("roles").map(String).filter((r): r is OrganisationRole => isOneOf(ORGANISATION_ROLES, r));
  if (!roles.length) errors.roles = "Choose at least one role.";
  return [...new Set(roles)];
}

/**
 * Adds a person by email. Someone without an account gets one and an email to set their password.
 * A staff account, or someone already in another organisation, cannot be added.
 */
export async function addMember(organisationId: string, input: { email: string; fullName: string; jobTitle: string | null; roles: OrganisationRole[] }, actorId: string, info: RequestInfo): Promise<Result> {
  const db = getDb();
  const [org] = await db.select({ id: organisations.id, name: organisations.name }).from(organisations).where(eq(organisations.id, organisationId));
  if (!org) return { ok: false, error: "This organisation no longer exists." };
  let [user] = await db.select({ id: users.id, kind: users.kind, status: users.status }).from(users).where(emailIs(input.email));
  let invited = false;
  if (user?.kind === "staff") return { ok: false, error: "This is an EW Travel staff email. Use the person's own work email." };
  if (user?.status === "deleted") return { ok: false, error: "This account was deleted." };
  if (user) {
    const [other] = await db.select({ organisationId: organisationMembers.organisationId }).from(organisationMembers).where(eq(organisationMembers.userId, user.id));
    if (other) return { ok: false, error: other.organisationId === organisationId ? "This person is already a member." : "This person already belongs to another organisation." };
  } else {
    const created = await inviteCustomer({ email: input.email, fullName: input.fullName }, `Your EW Travel account for ${org.name}`, actorId, info);
    if (!created.ok) return { ok: false, error: "This email was just used. Try again." };
    user = { id: created.userId, kind: "customer", status: "active" };
    invited = true;
  }
  const [row] = await db.insert(organisationMembers).values({ organisationId, userId: user.id, roles: input.roles, jobTitle: input.jobTitle })
    .onConflictDoNothing().returning({ userId: organisationMembers.userId });
  if (!row) return { ok: false, error: "This person already belongs to an organisation." };
  await audit({ actorId, action: "organisation.member_added", entityType: "organisation", entityId: organisationId, after: { userId: user.id, roles: input.roles, invited }, ip: info.ip });
  if (!invited) {
    await mail({
      to: input.email,
      subject: `You were added to ${org.name} on EW Travel`,
      text: `Hello ${input.fullName},\n\nYou can now use EW Travel for ${org.name} as ${input.roles.map((r) => labelOf(ORGANISATION_ROLES, r)).join(", ")}.\n\n${siteUrl()}/account/organisation\n\nEW Travel`,
    });
  }
  return { ok: true };
}

export async function setMemberRoles(organisationId: string, userId: string, roles: OrganisationRole[], actorId: string, ip: string | null): Promise<Result> {
  if (!isUuid(userId) || !roles.length) return { ok: false, error: "Choose at least one role." };
  const db = getDb();
  const [before] = await db.select({ roles: organisationMembers.roles }).from(organisationMembers)
    .where(and(eq(organisationMembers.organisationId, organisationId), eq(organisationMembers.userId, userId)));
  if (!before) return { ok: false, error: "This person is no longer a member." };
  await db.update(organisationMembers).set({ roles }).where(and(eq(organisationMembers.organisationId, organisationId), eq(organisationMembers.userId, userId)));
  await audit({ actorId, action: "organisation.member_roles", entityType: "organisation", entityId: organisationId, before: { userId, roles: before.roles }, after: { userId, roles }, ip });
  return { ok: true };
}

/** The account stays; it just leaves the organisation. Requests it made stay with the organisation. */
export async function removeMember(organisationId: string, userId: string, actorId: string, ip: string | null): Promise<Result> {
  if (!isUuid(userId)) return { ok: false, error: "Not found." };
  const [row] = await getDb().delete(organisationMembers)
    .where(and(eq(organisationMembers.organisationId, organisationId), eq(organisationMembers.userId, userId))).returning({ roles: organisationMembers.roles });
  if (!row) return { ok: false, error: "This person is no longer a member." };
  await audit({ actorId, action: "organisation.member_removed", entityType: "organisation", entityId: organisationId, before: { userId, roles: row.roles }, ip });
  return { ok: true };
}

/** Reads the step rows of the procedure form. Empty rows are skipped. */
export function readStepsForm(form: FormData) {
  const errors: FieldErrors = {};
  const steps: Omit<Step, "position">[] = [];
  for (let i = 1; i <= MAX_STEPS; i++) {
    const name = text(form.get(`step${i}Name`)).slice(0, 80);
    const role = text(form.get(`step${i}Role`));
    if (!name) continue;
    if (!isOneOf(STEP_ROLES, role)) errors[`step${i}Role`] = "Choose who decides this step.";
    steps.push({ name, role: role as OrganisationRole });
  }
  return { errors, steps };
}

/** Replaces the procedure. Requests already sent keep the steps they were sent with. */
export async function setApprovalSteps(organisationId: string, steps: Omit<Step, "position">[], actorId: string, ip: string | null): Promise<Result> {
  const db = getDb();
  const before = await db.select({ position: approvalSteps.position, name: approvalSteps.name, role: approvalSteps.role }).from(approvalSteps)
    .where(eq(approvalSteps.organisationId, organisationId)).orderBy(asc(approvalSteps.position));
  await db.transaction(async (tx) => {
    await tx.delete(approvalSteps).where(eq(approvalSteps.organisationId, organisationId));
    if (steps.length) await tx.insert(approvalSteps).values(steps.map((s, i) => ({ organisationId, position: i + 1, name: s.name, role: s.role })));
  });
  await audit({ actorId, action: "organisation.steps_changed", entityType: "organisation", entityId: organisationId, before, after: steps, ip });
  return { ok: true };
}

// ---------- The organisation's own people ----------

export type Membership = { organisationId: string; name: string; type: string; roles: OrganisationRole[]; jobTitle: string | null };

export async function membershipFor(userId: string): Promise<Membership | null> {
  const [row] = await getDb().select({
    organisationId: organisations.id, name: organisations.name, type: organisations.type, roles: organisationMembers.roles, jobTitle: organisationMembers.jobTitle,
  }).from(organisationMembers).innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(organisationMembers.userId, userId), eq(organisations.isActive, true)));
  return row ?? null;
}

export const canRequest = (m: Membership) => m.roles.includes("requester") || m.roles.includes("org_admin");

async function membersWithRole(organisationId: string, role: OrganisationRole) {
  return getDb().select({ id: users.id, email: users.email, fullName: users.fullName }).from(organisationMembers)
    .innerJoin(users, eq(users.id, organisationMembers.userId))
    .where(and(eq(organisationMembers.organisationId, organisationId), sql`${role} = any(${organisationMembers.roles})`, eq(users.status, "active")));
}

export type TravelRequestInput = {
  travelType: TravelType; purpose: string; destination: string; departOn: string; returnOn: string | null; travellers: number;
  projectReference: string | null; budget: number | null; details: string; submissionKey: string;
};

export function readTravelRequestForm(form: FormData) {
  const errors: FieldErrors = {};
  const travelType = text(form.get("travelType"));
  if (!isOneOf(TRAVEL_TYPES, travelType)) errors.travelType = "Choose the kind of travel.";
  const purpose = text(form.get("purpose")).replace(/\s+/g, " ");
  if (purpose.length < 3 || purpose.length > 200) errors.purpose = "Say what the trip is for, up to 200 characters.";
  const destination = text(form.get("destination")).replace(/\s+/g, " ");
  if (destination.length < 2 || destination.length > 200) errors.destination = "Enter where you are travelling to.";
  const departOn = text(form.get("departOn"));
  if (!DATE_RE.test(departOn) || Number.isNaN(Date.parse(departOn))) errors.departOn = "Choose the departure date.";
  else if (departOn < todayMY()) errors.departOn = "Choose a date from today onwards.";
  const returnText = text(form.get("returnOn"));
  const returnOn = returnText || null;
  if (returnOn && (!DATE_RE.test(returnOn) || Number.isNaN(Date.parse(returnOn)))) errors.returnOn = "Enter a valid date.";
  else if (returnOn && !errors.departOn && returnOn < departOn) errors.returnOn = "The return date must be on or after the departure date.";
  const travellersText = text(form.get("travellers"));
  const travellers = Number(travellersText);
  if (!/^\d{1,4}$/.test(travellersText) || travellers < 1) errors.travellers = "Enter the number of travellers, from 1 to 9999.";
  const projectReference = text(form.get("projectReference")).slice(0, 80) || null;
  const budgetText = text(form.get("budget"));
  const budget = budgetText ? parseMoney(budgetText) : null;
  if (budgetText && budget === null) errors.budget = "Enter an amount, for example 12000.00.";
  const details = text(form.get("details")).slice(0, 5000);
  if (details.length < 10) errors.details = "Tell us who is travelling and anything the trip needs.";
  const key = text(form.get("submissionKey"));
  const values = { travelType, purpose, destination, departOn, returnOn: returnText, travellers: travellersText, projectReference: projectReference ?? "", budget: budgetText, details };
  const input: TravelRequestInput = {
    travelType: travelType as TravelType, purpose, destination, departOn, returnOn, travellers, projectReference, budget, details,
    submissionKey: isUuid(key) ? key : crypto.randomUUID(),
  };
  return { errors, values, input };
}

export async function createTravelRequest(user: AuthUser, input: TravelRequestInput, info: RequestInfo): Promise<{ ok: true; reference: string } | { ok: false; error: string }> {
  const member = await membershipFor(user.id);
  if (!member || !canRequest(member)) return { ok: false, error: "Only a requesting officer can send travel requests." };
  const db = getDb();
  const [already] = await db.select({ reference: travelRequests.reference }).from(travelRequests).where(eq(travelRequests.submissionKey, input.submissionKey));
  if (already) return { ok: true, reference: already.reference };
  const steps: Step[] = (await db.select().from(approvalSteps).where(eq(approvalSteps.organisationId, member.organisationId)).orderBy(asc(approvalSteps.position)))
    .map((s, i) => ({ position: i + 1, name: s.name, role: s.role }));
  const now = new Date();
  // No procedure set: the request is approved as soon as it is sent.
  const status: TravelRequestStatus = steps.length ? "pending_approval" : "approved";
  let saved: { id: string; reference: string } | undefined;
  for (let i = 0; i < 5 && !saved; i++) {
    [saved] = await db.insert(travelRequests).values({
      ...input, reference: newTravelRequestReference(), organisationId: member.organisationId, requestedById: user.id, status, steps,
      currentStep: 1, submittedAt: now, approvedAt: steps.length ? null : now,
    }).onConflictDoNothing().returning({ id: travelRequests.id, reference: travelRequests.reference });
    if (!saved) {
      const [same] = await db.select({ reference: travelRequests.reference }).from(travelRequests).where(eq(travelRequests.submissionKey, input.submissionKey));
      if (same) return { ok: true, reference: same.reference };
    }
  }
  if (!saved) throw new Error("Could not create a unique reference.");
  await audit({ actorId: user.id, action: "travel_request.create", entityType: "travel_request", entityId: saved.id, after: { reference: saved.reference, organisation: member.name, steps: steps.length }, ip: info.ip });
  if (steps[0]) await askForDecision(member.organisationId, steps[0], saved.reference, user.fullName, input.destination, user.id);
  else await tellStaffApproved(saved.reference, member.name);
  return { ok: true, reference: saved.reference };
}

async function askForDecision(organisationId: string, step: Step, reference: string, requester: string, destination: string, skipUserId: string) {
  for (const person of await membersWithRole(organisationId, step.role)) {
    if (person.id === skipUserId) continue;
    await mail({
      to: person.email,
      subject: `Travel request ${reference} needs your approval`,
      text: `Hello ${person.fullName},\n\n${requester} asked for travel to ${destination}. Step ${step.position}, "${step.name}", is waiting for you.\n\n${siteUrl()}/account/organisation/requests/${reference}\n\nEW Travel`,
    });
  }
}

async function tellStaffApproved(reference: string, organisation: string) {
  const team = process.env.CORPORATE_EMAIL?.trim();
  if (team) await mail({ to: team, subject: `Travel request ${reference} from ${organisation} is approved`, text: `It is ready for a quotation.\n\n${siteUrl()}/admin/travel-requests/${reference}` });
}

/** Requests in the member's organisation, newest first. */
export async function listOrganisationRequests(organisationId: string) {
  return getDb().select({ request: travelRequests, requestedBy: users.fullName }).from(travelRequests)
    .innerJoin(users, eq(users.id, travelRequests.requestedById))
    .where(eq(travelRequests.organisationId, organisationId)).orderBy(desc(travelRequests.createdAt)).limit(200);
}

/** The step a request is waiting on, or null when nobody needs to decide. */
export function waitingStep(r: { status: string; steps: unknown; currentStep: number }): Step | null {
  if (r.status !== "pending_approval") return null;
  return (r.steps as Step[])[r.currentStep - 1] ?? null;
}

/** Whether this member may decide the step the request is waiting on. Nobody approves their own request. */
export function canDecide(m: Membership, r: { organisationId: string; requestedById: string; status: string; steps: unknown; currentStep: number }, userId: string) {
  const step = waitingStep(r);
  return !!step && r.organisationId === m.organisationId && r.requestedById !== userId && m.roles.includes(step.role);
}

export async function decideRequest(user: AuthUser, reference: string, decision: "approved" | "rejected", comment: string | null, info: RequestInfo): Promise<Result> {
  const member = await membershipFor(user.id);
  if (!member) return { ok: false, error: "You are not part of an organisation." };
  if (decision === "rejected" && !comment) return { ok: false, error: "Say why it is not approved, so the officer can change it." };
  const db = getDb();
  const outcome = await db.transaction(async (tx) => {
    // Locked, so two approvers clicking at once cannot both decide the same step.
    const [r] = await tx.select().from(travelRequests).where(eq(travelRequests.reference, reference)).for("update");
    if (!r || r.organisationId !== member.organisationId) return { ok: false as const, error: "This request was not found." };
    if (!canDecide(member, r, user.id)) return { ok: false as const, error: r.requestedById === user.id ? "You cannot approve your own request." : "This request is not waiting for you." };
    const steps = r.steps as Step[];
    const step = steps[r.currentStep - 1]!;
    await tx.insert(approvals).values({ travelRequestId: r.id, position: step.position, stepName: step.name, decision, decidedById: user.id, comment });
    const last = r.currentStep >= steps.length;
    const now = new Date();
    const next = decision === "rejected"
      ? { status: "rejected" as const, rejectedAt: now }
      : last ? { status: "approved" as const, approvedAt: now, currentStep: r.currentStep + 1 } : { currentStep: r.currentStep + 1 };
    await tx.update(travelRequests).set(next).where(eq(travelRequests.id, r.id));
    return { ok: true as const, r, step, nextStep: decision === "approved" && !last ? steps[r.currentStep]! : null, done: decision === "approved" && last };
  });
  if (!outcome.ok) return outcome;
  const { r, step, nextStep, done } = outcome;
  await audit({ actorId: user.id, action: `travel_request.${decision}`, entityType: "travel_request", entityId: r.id, after: { reference, step: step.position, stepName: step.name, comment }, ip: info.ip });
  const [requester] = await db.select({ email: users.email, fullName: users.fullName }).from(users).where(eq(users.id, r.requestedById));
  if (nextStep) await askForDecision(r.organisationId, nextStep, reference, requester?.fullName ?? "An officer", r.destination, r.requestedById);
  if (done) await tellStaffApproved(reference, member.name);
  if (requester && (decision === "rejected" || done)) {
    await mail({
      to: requester.email,
      subject: decision === "rejected" ? `Travel request ${reference} was not approved` : `Travel request ${reference} is approved`,
      text: decision === "rejected"
        ? `Hello ${requester.fullName},\n\n${user.fullName} did not approve step "${step.name}".\nReason: ${comment}\n\n${siteUrl()}/account/organisation/requests/${reference}\n\nEW Travel`
        : `Hello ${requester.fullName},\n\nEvery step is approved. EW Travel will send you a quotation.\n\n${siteUrl()}/account/organisation/requests/${reference}\n\nEW Travel`,
    });
  }
  return { ok: true };
}

/** The officer who sent it can withdraw a request until it is booked. */
export async function cancelRequest(user: AuthUser, reference: string, info: RequestInfo): Promise<Result> {
  const db = getDb();
  const [r] = await db.update(travelRequests).set({ status: "cancelled" })
    .where(and(eq(travelRequests.reference, reference), eq(travelRequests.requestedById, user.id), inArray(travelRequests.status, ["pending_approval", "approved", "quoted"])))
    .returning({ id: travelRequests.id });
  if (!r) return { ok: false, error: "This request can no longer be withdrawn." };
  await db.update(quotations).set({ status: "cancelled" }).where(and(eq(quotations.travelRequestId, r.id), inArray(quotations.status, ["draft", "sent"])));
  await audit({ actorId: user.id, action: "travel_request.cancelled", entityType: "travel_request", entityId: r.id, after: { reference }, ip: info.ip });
  return { ok: true };
}

// ---------- One request, for its organisation and for staff ----------

export async function getTravelRequest(reference: string) {
  const db = getDb();
  const [row] = await db.select({ request: travelRequests, organisation: organisations.name, requestedBy: users.fullName, requesterEmail: users.email })
    .from(travelRequests).innerJoin(organisations, eq(organisations.id, travelRequests.organisationId)).innerJoin(users, eq(users.id, travelRequests.requestedById))
    .where(eq(travelRequests.reference, reference));
  if (!row) return null;
  const [decisions, quotes] = await Promise.all([
    db.select({ approval: approvals, by: users.fullName }).from(approvals).innerJoin(users, eq(users.id, approvals.decidedById))
      .where(eq(approvals.travelRequestId, row.request.id)).orderBy(asc(approvals.position)),
    db.select().from(quotations).where(eq(quotations.travelRequestId, row.request.id)).orderBy(asc(quotations.createdAt)),
  ]);
  const versions = quotes.length
    ? await db.select().from(quotationVersions).where(inArray(quotationVersions.quotationId, quotes.map((q) => q.id))).orderBy(asc(quotationVersions.version))
    : [];
  return {
    ...row.request, organisation: row.organisation, requestedBy: row.requestedBy, requesterEmail: row.requesterEmail,
    decisions: decisions.map((d) => ({ ...d.approval, by: d.by })),
    quotations: quotes.map((q) => ({ ...q, versions: versions.filter((v) => v.quotationId === q.id) })),
  };
}

export type TravelRequestDetail = NonNullable<Awaited<ReturnType<typeof getTravelRequest>>>;

/** Every step with the time it happened, oldest first: sent, each decision, quotations, acceptance and booking. */
export function timeline(r: TravelRequestDetail): { at: Date; text: string }[] {
  const events: { at: Date; text: string }[] = [{ at: r.submittedAt, text: `Sent by ${r.requestedBy}` }];
  for (const d of r.decisions) {
    events.push({ at: d.decidedAt, text: `Step ${d.position}, ${d.stepName}: ${d.decision === "approved" ? "approved" : "not approved"} by ${d.by}${d.comment ? ` ("${d.comment}")` : ""}` });
  }
  if (r.approvedAt) events.push({ at: r.approvedAt, text: (r.steps as Step[]).length ? "Fully approved" : "Approved (no approval steps set)" });
  for (const q of r.quotations) {
    for (const v of q.versions) if (v.sentAt) events.push({ at: v.sentAt, text: `Quotation ${q.number} version ${v.version} sent: ${formatMoney(v.totalAmount, v.currency)}` });
    if (q.acceptedAt) events.push({ at: q.acceptedAt, text: `Quotation ${q.number} version ${q.acceptedVersion} accepted` });
  }
  if (r.bookedAt) events.push({ at: r.bookedAt, text: "Booking made" });
  if (r.rejectedAt) events.push({ at: r.rejectedAt, text: "Closed: not approved" });
  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export async function listTravelRequests(show: TravelRequestStatus | "open" | "all") {
  const where = show === "all" ? undefined
    : show === "open" ? inArray(travelRequests.status, ["approved", "quoted"])
    : eq(travelRequests.status, show);
  return getDb().select({ request: travelRequests, organisation: organisations.name, requestedBy: users.fullName }).from(travelRequests)
    .innerJoin(organisations, eq(organisations.id, travelRequests.organisationId)).innerJoin(users, eq(users.id, travelRequests.requestedById))
    .where(where).orderBy(desc(travelRequests.createdAt)).limit(200);
}

export const requestStatusLabel = (s: string) => labelOf(TRAVEL_REQUEST_STATUSES, s);

/** Requests this member can decide now, for the "Waiting for you" list. */
export async function awaitingDecision(member: Membership, userId: string) {
  const rows = await getDb().select({ request: travelRequests, requestedBy: users.fullName }).from(travelRequests)
    .innerJoin(users, eq(users.id, travelRequests.requestedById))
    .where(and(eq(travelRequests.organisationId, member.organisationId), eq(travelRequests.status, "pending_approval"), ne(travelRequests.requestedById, userId)))
    .orderBy(asc(travelRequests.submittedAt));
  return rows.filter((r) => canDecide(member, r.request, userId));
}

