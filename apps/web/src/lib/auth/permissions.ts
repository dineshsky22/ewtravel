// Staff permissions and the default roles. The code is the source of truth:
// `npm run db:seed` writes these roles into the database, and the checks below read permissions from there.
// Plain TypeScript only (no path aliases, no enums), because scripts/seed.ts runs this file directly with Node.

export const PERMISSIONS = {
  "admin.access": "Open the staff admin",
  "users.read": "See customers and staff",
  "users.manage": "Suspend or reactivate customers",
  "staff.manage": "Add staff and change their status",
  "roles.assign": "Give or remove staff roles",
  "audit.read": "See the audit log",
  "bookings.read": "See bookings",
  "bookings.manage": "Create and change bookings",
  "cases.manage": "Handle cancellation and change requests",
  "enquiries.manage": "Handle corporate quotation requests",
  "corporate.manage": "Manage organisation accounts, travel requests, quotations, tenders and groups",
  "suppliers.manage": "Add suppliers and change their details",
  "payments.read": "See payments",
  "payments.refund": "Approve refunds",
  "products.manage": "Create and publish products",
  "content.manage": "Edit website content",
  "promotions.manage": "Create and stop promotion codes",
  "reports.read": "See sales reports",
  "sos.manage": "Edit SOS numbers and embassies",
} as const;

export type Permission = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as Permission[];

export type RoleDefinition = {
  key: string;
  name: string;
  description: string;
  permissions: readonly Permission[];
};

export const ROLES: readonly RoleDefinition[] = [
  {
    key: "super_admin",
    name: "Super admin",
    description: "Everything, including giving any role.",
    permissions: ALL,
  },
  {
    key: "admin",
    name: "Admin",
    description: "Everything except giving or removing the super admin role.",
    permissions: ALL,
  },
  {
    key: "booking_staff",
    name: "Booking staff",
    description: "Handles bookings, changes and cancellations for customers.",
    permissions: ["admin.access", "users.read", "bookings.read", "bookings.manage", "cases.manage", "enquiries.manage", "corporate.manage", "payments.read"],
  },
  {
    key: "finance",
    name: "Finance",
    description: "Checks payments and approves refunds.",
    permissions: ["admin.access", "users.read", "bookings.read", "payments.read", "payments.refund", "audit.read", "reports.read"],
  },
  {
    key: "content_editor",
    name: "Content editor",
    description: "Edits products and website content.",
    permissions: ["admin.access", "products.manage", "suppliers.manage", "content.manage", "promotions.manage", "sos.manage"],
  },
  {
    key: "support",
    name: "Customer support",
    description: "Looks up customers and bookings to answer questions. Read only.",
    permissions: ["admin.access", "users.read", "bookings.read", "payments.read"],
  },
];

/** Only someone who already has this role can give it or take it away. */
export const SUPER_ADMIN_ROLE = "super_admin";

export function isPermission(value: string): value is Permission {
  return Object.hasOwn(PERMISSIONS, value);
}
