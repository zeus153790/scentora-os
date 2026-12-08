export type ModuleKey =
  | "dashboard"
  | "inventory"
  | "purchasing"
  | "suppliers"
  | "sales"
  | "orders"
  | "customers"
  | "payments"
  | "expenses"
  | "finance"
  | "reports"
  | "staff-permissions"
  | "settings";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export interface MetricCard {
  readonly label: string;
  readonly value: string;
  readonly helper: string;
  readonly trend?: string;
  readonly tone?: StatusTone;
}

export interface DataRecord {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly amount?: string;
  readonly status: string;
  readonly tone: StatusTone;
  readonly metadata: readonly string[];
}

export interface WorkflowStep {
  readonly title: string;
  readonly body: string;
  readonly status: string;
}

export interface ModulePageDefinition {
  readonly key: ModuleKey;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly primaryAction: string;
  readonly secondaryAction: string;
  readonly notice: string;
  readonly tabs: readonly string[];
  readonly metrics: readonly MetricCard[];
  readonly records: readonly DataRecord[];
  readonly workflow: readonly WorkflowStep[];
  readonly safeguards: readonly string[];
}

export const moduleKeys = [
  "dashboard",
  "inventory",
  "purchasing",
  "suppliers",
  "sales",
  "orders",
  "customers",
  "payments",
  "expenses",
  "finance",
  "reports",
  "staff-permissions",
  "settings",
] as const satisfies readonly ModuleKey[];

export function isModuleKey(value: string): value is ModuleKey {
  return moduleKeys.includes(value as ModuleKey);
}

export function getModulePage(key: ModuleKey): ModulePageDefinition {
  return modulePages[key];
}

const commonSafeguards = [
  "Demo values are UI placeholders only, not authoritative business records.",
  "The browser UI does not calculate final stock, profit, tenant access, or permission decisions.",
  "Future mutations must go through server actions, backend validation, tenant context, audit logging, and permission checks.",
] as const;

const modulePages: Record<ModuleKey, ModulePageDefinition> = {
  dashboard: {
    key: "dashboard",
    eyebrow: "Executive overview",
    title: "Business dashboard",
    description:
      "A premium operating overview for sales, orders, payments, catalogue readiness, inventory alerts, and recent activity.",
    primaryAction: "Review today",
    secondaryAction: "Export preview",
    notice:
      "Financial and operational cards below use clearly marked demo data until approved reporting services are connected.",
    tabs: [
      "Today",
      "Yesterday",
      "Last 7 days",
      "Last 30 days",
      "This month",
      "Previous month",
      "Custom range",
    ],
    metrics: [
      {
        label: "Total revenue",
        value: "MMK 8.42M",
        helper: "Demo gross sales for selected period",
        trend: "+12.4%",
        tone: "success",
      },
      {
        label: "Gross profit",
        value: "MMK 2.71M",
        helper: "Demo only, awaiting approved costing",
        trend: "+8.1%",
        tone: "info",
      },
      {
        label: "Total orders",
        value: "186",
        helper: "POS and online order preview",
        trend: "+24",
        tone: "success",
      },
      {
        label: "Inventory valuation",
        value: "MMK 42.6M",
        helper: "Illustrative valuation, not ledger-derived",
        trend: "Review",
        tone: "warning",
      },
    ],
    records: [
      {
        id: "TXN-1001",
        title: "Creed Aventus 10 ml decant",
        subtitle: "Recent transaction",
        amount: "MMK 145,000",
        status: "Paid",
        tone: "success",
        metadata: ["Cash", "Yangon boutique", "Sales Staff: May"],
      },
      {
        id: "ORD-8841",
        title: "Maison Francis Kurkdjian order",
        subtitle: "Pending fulfilment",
        amount: "MMK 320,000",
        status: "Reserved",
        tone: "warning",
        metadata: ["Reservation expires today", "2 shipments", "Customer: Thura"],
      },
      {
        id: "INV-LOW-12",
        title: "2 ml atomizer bottle",
        subtitle: "Low-stock product",
        amount: "38 units",
        status: "Low stock",
        tone: "danger",
        metadata: ["Packaging", "Reorder threshold: 50", "Supplier: Bangkok Glass"],
      },
    ],
    workflow: [
      {
        title: "Revenue performance",
        body: "Chart area reserved for approved sales reporting service.",
        status: "Demo chart",
      },
      {
        title: "Payment overview",
        body: "Cash, bank transfer, mobile payment, COD, and courier remittance are separated.",
        status: "Controlled preview",
      },
      {
        title: "Recent activity",
        body: "Audit-backed activity timeline will be connected only through server-side sources.",
        status: "Pending integration",
      },
    ],
    safeguards: commonSafeguards,
  },
  inventory: {
    key: "inventory",
    eyebrow: "Inventory operations",
    title: "Inventory overview",
    description:
      "Operational stock workspace for full bottles, testers, finished decants, source liquid, packaging, movements, adjustments, and alerts.",
    primaryAction: "New adjustment draft",
    secondaryAction: "View movement history",
    notice:
      "Stock quantities shown here are demonstration UI only. Real availability must come from the immutable stock movement ledger.",
    tabs: [
      "Overview",
      "Stock on hand",
      "Full bottles",
      "Testers",
      "Finished decants",
      "Packaging",
      "Movements",
      "Receiving",
      "Adjustments",
      "Low-stock alerts",
      "History",
    ],
    metrics: [
      {
        label: "Available quantity",
        value: "1,248",
        helper: "Demo stock units across locations",
        tone: "success",
      },
      {
        label: "Reserved quantity",
        value: "186",
        helper: "Demo customer reservations",
        tone: "warning",
      },
      {
        label: "Quarantined",
        value: "17",
        helper: "Damaged or inspection stock",
        tone: "danger",
      },
      {
        label: "Low-stock SKUs",
        value: "12",
        helper: "Threshold preview",
        tone: "warning",
      },
    ],
    records: [
      {
        id: "SKU-DCT-AVT-10",
        title: "Creed Aventus 10 ml decant",
        subtitle: "Finished decant units",
        amount: "24 available",
        status: "Low stock",
        tone: "warning",
        metadata: ["Reserved: 8", "Quarantined: 0", "Last movement: Receiving"],
      },
      {
        id: "SKU-FB-BDC-100",
        title: "Bleu de Chanel 100 ml",
        subtitle: "Retail bottle",
        amount: "6 available",
        status: "In stock",
        tone: "success",
        metadata: ["Reserved: 1", "Location: Main boutique", "Last movement: Transfer"],
      },
      {
        id: "PACK-ATOM-2",
        title: "2 ml atomizer bottle",
        subtitle: "Packaging material",
        amount: "38 available",
        status: "Reorder",
        tone: "danger",
        metadata: ["Reserved: 0", "Threshold: 50", "Last movement: Consumption"],
      },
    ],
    workflow: [
      {
        title: "Source fragrance liquid",
        body: "Liquid allocated to decant production must not also appear as available full-bottle stock.",
        status: "Business rule",
      },
      {
        title: "Finished decants",
        body: "Finished units are tracked separately from source bottles and packaging inputs.",
        status: "Separated",
      },
      {
        title: "Stock adjustments",
        body: "Adjustment UI is draft-only until a server-side approval and posting command exists.",
        status: "Draft only",
      },
    ],
    safeguards: commonSafeguards,
  },
  purchasing: {
    key: "purchasing",
    eyebrow: "Procurement",
    title: "Purchasing",
    description:
      "Purchase orders, expected arrivals, foreign currency costs, attachments, receiving progress, and purchase history.",
    primaryAction: "Create purchase order",
    secondaryAction: "Receiving records",
    notice:
      "FX values in this UI are indicative unless marked approved by a future backend approval workflow.",
    tabs: ["Overview", "Purchase orders", "Create PO", "PO details", "Receiving", "History"],
    metrics: [
      {
        label: "Open POs",
        value: "9",
        helper: "Demo purchase orders",
        tone: "info",
      },
      {
        label: "Expected arrivals",
        value: "4",
        helper: "Due within 14 days",
        tone: "warning",
      },
      {
        label: "Pending receiving",
        value: "MMK 18.7M",
        helper: "Indicative landed value",
        tone: "neutral",
      },
      {
        label: "FX approvals",
        value: "3",
        helper: "Manual rates awaiting approval",
        tone: "warning",
      },
    ],
    records: [
      {
        id: "PO-2026-0041",
        title: "Dubai niche fragrance restock",
        subtitle: "Supplier: Oud Maison Trading",
        amount: "USD 4,820",
        status: "Partially received",
        tone: "warning",
        metadata: ["Expected: 15 Dec", "FX: Indicative", "Attachments: 2"],
      },
      {
        id: "PO-2026-0042",
        title: "Atomizer and labels",
        subtitle: "Supplier: Bangkok Glass",
        amount: "THB 38,400",
        status: "Ordered",
        tone: "info",
        metadata: ["Expected: 21 Dec", "FX: Approved", "Receiving: 0%"],
      },
      {
        id: "PO-2026-0043",
        title: "Designer tester bundle",
        subtitle: "Supplier: Singapore Wholesale",
        amount: "SGD 1,260",
        status: "Draft",
        tone: "neutral",
        metadata: ["Expected: Not set", "FX: Missing", "Attachments: 0"],
      },
    ],
    workflow: [
      {
        title: "Supplier selection",
        body: "PO creation starts from an approved supplier and configured currency.",
        status: "Required",
      },
      {
        title: "Product selection",
        body: "Catalogue variants are selected from the backend-supported catalogue module.",
        status: "Integration point",
      },
      {
        title: "Receiving progress",
        body: "Accepted receipts will post inventory only through server-side stock commands.",
        status: "Protected",
      },
    ],
    safeguards: commonSafeguards,
  },
  suppliers: {
    key: "suppliers",
    eyebrow: "Supplier management",
    title: "Suppliers",
    description:
      "Directory, supplier contacts, purchase history, balances, payment history, and private notes.",
    primaryAction: "Add supplier draft",
    secondaryAction: "View balances",
    notice:
      "Supplier balances are display placeholders until purchasing and payment ledgers are connected.",
    tabs: ["Directory", "Details", "Contacts", "Purchase history", "Balances", "Payments", "Notes"],
    metrics: [
      {
        label: "Active suppliers",
        value: "18",
        helper: "Approved and preferred",
        tone: "success",
      },
      {
        label: "Outstanding balance",
        value: "MMK 22.4M",
        helper: "Demo balance preview",
        tone: "warning",
      },
      {
        label: "Countries",
        value: "7",
        helper: "UAE, Thailand, Singapore, China, France",
        tone: "info",
      },
      {
        label: "Inactive",
        value: "3",
        helper: "Archived supplier records",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "SUP-001",
        title: "Oud Maison Trading",
        subtitle: "Contact: Farid Al Mansoori",
        amount: "USD 12,840",
        status: "Preferred",
        tone: "success",
        metadata: ["Country: UAE", "Currency: USD", "Outstanding: USD 2,410"],
      },
      {
        id: "SUP-002",
        title: "Bangkok Glass",
        subtitle: "Contact: Niran S.",
        amount: "THB 144,000",
        status: "Active",
        tone: "info",
        metadata: ["Country: Thailand", "Currency: THB", "Packaging supplier"],
      },
      {
        id: "SUP-003",
        title: "Paris Select Distribution",
        subtitle: "Contact: Claire Moreau",
        amount: "EUR 3,900",
        status: "Review",
        tone: "warning",
        metadata: ["Country: France", "Currency: EUR", "Documents pending"],
      },
    ],
    workflow: [
      {
        title: "Supplier directory",
        body: "Central source for supplier profile, currency, payment terms, and contact people.",
        status: "UI ready",
      },
      {
        title: "Balances",
        body: "Balances must come from purchase, payment, and adjustment records.",
        status: "Backend required",
      },
      {
        title: "Private notes",
        body: "Notes require tenant-scoped audit and permission controls before persistence.",
        status: "Not saved in UI",
      },
    ],
    safeguards: commonSafeguards,
  },
  sales: {
    key: "sales",
    eyebrow: "Sales operations",
    title: "Sales",
    description:
      "Historical sales, sale details, payment details, refund requests, return inspection, and receipt view.",
    primaryAction: "Open sale details",
    secondaryAction: "Receipt preview",
    notice:
      "Sales records here are static demo entries. Mock UI actions do not create real sales or refunds.",
    tabs: [
      "Overview",
      "Sales list",
      "Sale details",
      "Payment details",
      "Refund requests",
      "Return inspection",
      "Receipt view",
    ],
    metrics: [
      {
        label: "Total sales",
        value: "164",
        helper: "Demo transactions",
        tone: "success",
      },
      {
        label: "Average order value",
        value: "MMK 92,300",
        helper: "Demo AOV",
        tone: "info",
      },
      {
        label: "Pending refunds",
        value: "4",
        helper: "Inspection required",
        tone: "warning",
      },
      {
        label: "Completed receipts",
        value: "158",
        helper: "Receipt preview count",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "SALE-2026-1181",
        title: "Walk-in sale",
        subtitle: "Customer: Ei Mon",
        amount: "MMK 245,000",
        status: "Paid",
        tone: "success",
        metadata: ["Items: 3", "Discount: MMK 10,000", "Salesperson: May"],
      },
      {
        id: "SALE-2026-1182",
        title: "Online confirmed sale",
        subtitle: "Customer: Thura",
        amount: "MMK 118,000",
        status: "Partially paid",
        tone: "warning",
        metadata: ["Items: 2", "Payment: Bank transfer", "Salesperson: Zeus"],
      },
      {
        id: "SALE-2026-1176",
        title: "Return requested",
        subtitle: "Customer: Aung Khant",
        amount: "MMK 78,000",
        status: "Inspection",
        tone: "danger",
        metadata: ["Items: 1", "Reason: Leakage claim", "Receipt available"],
      },
    ],
    workflow: [
      {
        title: "Payment details",
        body: "Payments must be verified separately from sales display.",
        status: "Separated",
      },
      {
        title: "Returns",
        body: "Return inspection captures condition before refund or restock decisions.",
        status: "Controlled",
      },
      {
        title: "Receipts",
        body: "Receipt preview is printable UI only until sales backend integration is complete.",
        status: "Preview",
      },
    ],
    safeguards: commonSafeguards,
  },
  orders: {
    key: "orders",
    eyebrow: "Order management",
    title: "Orders",
    description:
      "All order statuses, partial fulfilment, reservations, multiple shipments, tracking information, notes, and timelines.",
    primaryAction: "Create order draft",
    secondaryAction: "Review reservations",
    notice:
      "Order status transitions are UI-only. Real fulfilment must be server-authorized and stock-aware.",
    tabs: [
      "All orders",
      "Pending",
      "Confirmed",
      "Reserved",
      "Processing",
      "Partially fulfilled",
      "Shipped",
      "Delivered",
      "Cancelled",
      "Refunded",
    ],
    metrics: [
      {
        label: "Open orders",
        value: "42",
        helper: "Demo open order count",
        tone: "info",
      },
      {
        label: "Reserved",
        value: "16",
        helper: "Stock reservation preview",
        tone: "warning",
      },
      {
        label: "Partial fulfilment",
        value: "7",
        helper: "Multiple shipment cases",
        tone: "warning",
      },
      {
        label: "Delivered",
        value: "128",
        helper: "Selected period",
        tone: "success",
      },
    ],
    records: [
      {
        id: "ORD-2026-8841",
        title: "Gift bundle order",
        subtitle: "Customer: Thura",
        amount: "MMK 320,000",
        status: "Reserved",
        tone: "warning",
        metadata: ["Reservation expires: Today", "Shipments: 2", "Payment: Pending verification"],
      },
      {
        id: "ORD-2026-8842",
        title: "Decant discovery set",
        subtitle: "Customer: Hnin",
        amount: "MMK 96,000",
        status: "Processing",
        tone: "info",
        metadata: ["Items: 6", "Delivery: Yangon", "Timeline: 4 events"],
      },
      {
        id: "ORD-2026-8838",
        title: "Retail bottle delivery",
        subtitle: "Customer: Ko Min",
        amount: "MMK 420,000",
        status: "Shipped",
        tone: "success",
        metadata: ["Tracking: YGN-99182", "Courier: Royal", "COD: Yes"],
      },
    ],
    workflow: [
      {
        title: "Reservation expiry",
        body: "Reservations need backend-controlled expiry and release of stock.",
        status: "Backend-owned",
      },
      {
        title: "Multiple shipments",
        body: "The details UI supports split fulfilment and tracking per shipment.",
        status: "Supported UI",
      },
      {
        title: "Status history",
        body: "Timeline entries should be audit-backed when connected.",
        status: "Audit required",
      },
    ],
    safeguards: commonSafeguards,
  },
  customers: {
    key: "customers",
    eyebrow: "Customer CRM",
    title: "Customers",
    description:
      "Customer directory, contact details, purchase history, total spending, order count, notes, activity, and tags.",
    primaryAction: "Add customer draft",
    secondaryAction: "Segment customers",
    notice:
      "Customer totals are demo values until connected to approved order and sales queries.",
    tabs: ["Directory", "Customer details", "Purchase history", "Activity", "Tags", "Notes"],
    metrics: [
      {
        label: "Customers",
        value: "1,284",
        helper: "Demo customer count",
        tone: "info",
      },
      {
        label: "VIP customers",
        value: "64",
        helper: "Tagged high-value customers",
        tone: "success",
      },
      {
        label: "Inactive",
        value: "219",
        helper: "No purchase in 90 days",
        tone: "warning",
      },
      {
        label: "Average spend",
        value: "MMK 188,000",
        helper: "Demo lifetime average",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "CUS-001",
        title: "Ei Mon",
        subtitle: "09 421 000 111",
        amount: "MMK 1.82M",
        status: "VIP",
        tone: "success",
        metadata: ["Orders: 18", "Last purchase: 2 days ago", "Tags: Niche, Gift buyer"],
      },
      {
        id: "CUS-002",
        title: "Thura",
        subtitle: "thura@example.com",
        amount: "MMK 740,000",
        status: "Active",
        tone: "info",
        metadata: ["Orders: 7", "Last purchase: Today", "Tags: Decants"],
      },
      {
        id: "CUS-003",
        title: "Aung Khant",
        subtitle: "09 777 300 200",
        amount: "MMK 118,000",
        status: "Return review",
        tone: "warning",
        metadata: ["Orders: 2", "Open issue: 1", "Tags: Follow-up"],
      },
    ],
    workflow: [
      {
        title: "Customer profile",
        body: "Profile combines contacts, activity, tags, notes, and purchase history.",
        status: "UI ready",
      },
      {
        title: "Purchase history",
        body: "History must be read-only and sourced from sales/orders.",
        status: "Read-only",
      },
      {
        title: "Notes",
        body: "Notes need staff identity and audit controls before saving.",
        status: "Backend required",
      },
    ],
    safeguards: commonSafeguards,
  },
  payments: {
    key: "payments",
    eyebrow: "Payment control",
    title: "Payments",
    description:
      "Payment records, verification, allocations, refund history, COD collection, and courier remittance.",
    primaryAction: "Verify payment",
    secondaryAction: "COD reconciliation",
    notice:
      "Payment screenshots are evidence only and not proof of successful payment by themselves.",
    tabs: [
      "Overview",
      "Records",
      "Verification",
      "Allocations",
      "Refund history",
      "COD collection",
      "Courier remittance",
    ],
    metrics: [
      {
        label: "Pending verification",
        value: "18",
        helper: "Evidence review required",
        tone: "warning",
      },
      {
        label: "Verified today",
        value: "42",
        helper: "Demo payment records",
        tone: "success",
      },
      {
        label: "COD outstanding",
        value: "MMK 1.26M",
        helper: "Courier collections",
        tone: "warning",
      },
      {
        label: "Refunds",
        value: "MMK 184,000",
        helper: "Selected period",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "PAY-2026-5021",
        title: "Bank transfer evidence",
        subtitle: "Customer: Thura",
        amount: "MMK 160,000",
        status: "Needs verification",
        tone: "warning",
        metadata: ["Reference: KBZ-88291", "Attachment: Screenshot", "Allocation: ORD-8841"],
      },
      {
        id: "PAY-2026-5022",
        title: "Cash POS payment",
        subtitle: "Customer: Walk-in",
        amount: "MMK 245,000",
        status: "Verified",
        tone: "success",
        metadata: ["Method: Cash", "Session: CASH-18", "Sale: SALE-1181"],
      },
      {
        id: "COD-2026-091",
        title: "Courier COD collection",
        subtitle: "Royal Courier",
        amount: "MMK 420,000",
        status: "Awaiting remittance",
        tone: "info",
        metadata: ["Customer collection: Done", "Courier remittance: Pending", "Tracking: YGN-99182"],
      },
    ],
    workflow: [
      {
        title: "Verification",
        body: "Evidence preview does not equal successful payment. Staff must verify against actual account records.",
        status: "Important",
      },
      {
        title: "Allocations",
        body: "One payment can be allocated to orders, sales, or refunds through approved backend rules.",
        status: "Future integration",
      },
      {
        title: "COD vs remittance",
        body: "Customer COD collection and courier remittance are displayed as separate controls.",
        status: "Separated",
      },
    ],
    safeguards: commonSafeguards,
  },
  expenses: {
    key: "expenses",
    eyebrow: "Expense control",
    title: "Expenses",
    description:
      "Expense overview, expense list, creation draft, details, categories, attachments, and approval history.",
    primaryAction: "Create expense draft",
    secondaryAction: "Approval history",
    notice:
      "Expense approval decisions are not made in the UI. Backend approval workflows must be authoritative.",
    tabs: ["Overview", "Expense list", "Create expense", "Details", "Categories", "Approvals"],
    metrics: [
      {
        label: "Monthly expenses",
        value: "MMK 6.8M",
        helper: "Demo expense total",
        tone: "neutral",
      },
      {
        label: "Pending approval",
        value: "11",
        helper: "Submitted by staff",
        tone: "warning",
      },
      {
        label: "Approved",
        value: "38",
        helper: "Selected period",
        tone: "success",
      },
      {
        label: "Rejected",
        value: "2",
        helper: "Policy mismatch",
        tone: "danger",
      },
    ],
    records: [
      {
        id: "EXP-2026-301",
        title: "Packaging materials",
        subtitle: "Category: Supplies",
        amount: "MMK 820,000",
        status: "Pending approval",
        tone: "warning",
        metadata: ["Submitted by: May", "Attachment: Invoice", "Method: Bank transfer"],
      },
      {
        id: "EXP-2026-302",
        title: "Boutique rent",
        subtitle: "Category: Rent",
        amount: "MMK 2,400,000",
        status: "Approved",
        tone: "success",
        metadata: ["Submitted by: Zeus", "Recurring", "Paid: Yes"],
      },
      {
        id: "EXP-2026-303",
        title: "Courier adjustment",
        subtitle: "Category: Logistics",
        amount: "MMK 36,000",
        status: "Needs evidence",
        tone: "danger",
        metadata: ["Submitted by: Nandar", "Attachment missing", "Approval required"],
      },
    ],
    workflow: [
      {
        title: "Create expense",
        body: "Fields include date, category, amount, currency, payment method, attachment, submitter, and approval status.",
        status: "UI ready",
      },
      {
        title: "Categories",
        body: "Expense categories should be configurable from settings.",
        status: "Configurable",
      },
      {
        title: "Approval history",
        body: "Approvals require backend audit trail and permission checks.",
        status: "Backend-owned",
      },
    ],
    safeguards: commonSafeguards,
  },
  finance: {
    key: "finance",
    eyebrow: "Financial overview",
    title: "Finance",
    description:
      "Revenue summary, gross profit, expenses, net profit, cash reconciliation, inventory valuation, and financial history.",
    primaryAction: "Review reconciliation",
    secondaryAction: "Financial history",
    notice:
      "Revenue, gross profit, and net profit are different measures. Demo figures are not accounting records.",
    tabs: [
      "Dashboard",
      "Revenue summary",
      "Gross profit",
      "Expenses",
      "Net profit",
      "Cash reconciliation",
      "Inventory valuation",
      "History",
    ],
    metrics: [
      {
        label: "Revenue",
        value: "MMK 8.42M",
        helper: "Demo sales revenue",
        tone: "success",
      },
      {
        label: "Gross profit",
        value: "MMK 2.71M",
        helper: "Demo only, pending costing approval",
        tone: "info",
      },
      {
        label: "Expenses",
        value: "MMK 1.04M",
        helper: "Approved expense preview",
        tone: "warning",
      },
      {
        label: "Net profit",
        value: "Not authoritative",
        helper: "Formula approval required",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "FIN-REV",
        title: "Revenue summary",
        subtitle: "Sales and orders",
        amount: "MMK 8.42M",
        status: "Demo",
        tone: "info",
        metadata: ["Cash: 38%", "Bank: 44%", "Mobile: 18%"],
      },
      {
        id: "FIN-CASH",
        title: "Cash reconciliation",
        subtitle: "Session CASH-18",
        amount: "MMK 1.22M",
        status: "Variance review",
        tone: "warning",
        metadata: ["Expected: MMK 1.24M", "Counted: MMK 1.22M", "Variance: -20,000"],
      },
      {
        id: "FIN-INV",
        title: "Inventory valuation",
        subtitle: "Stock valuation preview",
        amount: "MMK 42.6M",
        status: "Indicative",
        tone: "neutral",
        metadata: ["Full bottles", "Finished decants", "Packaging"],
      },
    ],
    workflow: [
      {
        title: "Revenue",
        body: "Revenue must come from approved sales/order/payment records.",
        status: "Backend source",
      },
      {
        title: "Gross profit",
        body: "Gross profit depends on approved costing and stock valuation rules.",
        status: "Costing required",
      },
      {
        title: "Net profit",
        body: "Net profit is intentionally not shown as authoritative until accounting rules are approved.",
        status: "Protected",
      },
    ],
    safeguards: commonSafeguards,
  },
  reports: {
    key: "reports",
    eyebrow: "Analytics",
    title: "Reports",
    description:
      "Sales, product performance, inventory, customer, payment, expense, and financial reports with filters and export UI.",
    primaryAction: "Generate preview",
    secondaryAction: "Print layout",
    notice:
      "Export and print controls are UI placeholders until real reporting queries and permissions are connected.",
    tabs: [
      "Sales",
      "Product performance",
      "Inventory",
      "Customer",
      "Payment",
      "Expense",
      "Financial",
    ],
    metrics: [
      {
        label: "Saved report views",
        value: "12",
        helper: "Demo report presets",
        tone: "info",
      },
      {
        label: "Scheduled exports",
        value: "0",
        helper: "Not enabled",
        tone: "neutral",
      },
      {
        label: "Available filters",
        value: "24",
        helper: "Date, channel, status, product, staff",
        tone: "success",
      },
      {
        label: "Print layouts",
        value: "7",
        helper: "One per report family",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "RPT-SALES",
        title: "Sales report",
        subtitle: "Revenue, orders, AOV, salesperson",
        status: "Preview",
        tone: "info",
        metadata: ["Date range", "Payment status", "Channel"],
      },
      {
        id: "RPT-PRODUCT",
        title: "Product performance",
        subtitle: "Top fragrances, categories, sizes",
        status: "Preview",
        tone: "info",
        metadata: ["Brand", "Category", "Variant type"],
      },
      {
        id: "RPT-FINANCE",
        title: "Financial report",
        subtitle: "Revenue, gross profit, expenses",
        status: "Restricted",
        tone: "warning",
        metadata: ["Requires finance permission", "Export approval", "Print layout"],
      },
    ],
    workflow: [
      {
        title: "Date range",
        body: "Reports support today, yesterday, last 7 days, last 30 days, month presets, and custom date range.",
        status: "UI ready",
      },
      {
        title: "Export",
        body: "Export interface must enforce permission and audit requirements.",
        status: "Backend required",
      },
      {
        title: "Print",
        body: "Print layouts are designed for operational review, not official accounting documents.",
        status: "Preview",
      },
    ],
    safeguards: commonSafeguards,
  },
  "staff-permissions": {
    key: "staff-permissions",
    eyebrow: "Access control",
    title: "Staff & Permissions",
    description:
      "Staff directory, profiles, roles, permission matrix, membership status, activity logs, and access-denied states.",
    primaryAction: "Invite staff draft",
    secondaryAction: "Permission matrix",
    notice:
      "UI visibility is not authorization. The backend must control all permissions, memberships, and tenant isolation.",
    tabs: [
      "Staff directory",
      "Staff profile",
      "Roles",
      "Permission matrix",
      "Membership status",
      "Activity logs",
      "Access denied",
    ],
    metrics: [
      {
        label: "Active staff",
        value: "8",
        helper: "Demo staff count",
        tone: "success",
      },
      {
        label: "Pending invites",
        value: "3",
        helper: "Invitation pending",
        tone: "warning",
      },
      {
        label: "Roles",
        value: "6",
        helper: "Owner, Admin, Manager, Sales, Inventory, Accountant",
        tone: "info",
      },
      {
        label: "Denied attempts",
        value: "5",
        helper: "Audit log preview",
        tone: "danger",
      },
    ],
    records: [
      {
        id: "STAFF-001",
        title: "Zeus",
        subtitle: "Owner",
        status: "Active",
        tone: "success",
        metadata: ["All permissions", "MFA recommended", "Last active: Today"],
      },
      {
        id: "STAFF-002",
        title: "May",
        subtitle: "Sales Staff",
        status: "Active",
        tone: "success",
        metadata: ["POS", "Sales view", "No finance access"],
      },
      {
        id: "STAFF-003",
        title: "Nandar",
        subtitle: "Inventory Staff",
        status: "Invitation pending",
        tone: "warning",
        metadata: ["Inventory draft", "Receiving view", "Expires in 3 days"],
      },
    ],
    workflow: [
      {
        title: "Roles",
        body: "Owner, Administrator, Manager, Sales Staff, Inventory Staff, and Accountant roles are represented.",
        status: "Configured UI",
      },
      {
        title: "Permission matrix",
        body: "Matrix is display-only until backend RBAC is connected.",
        status: "Backend-owned",
      },
      {
        title: "Access denied",
        body: "Access-denied states explain missing permission, revoked membership, or approval requirement.",
        status: "Supported",
      },
    ],
    safeguards: commonSafeguards,
  },
  settings: {
    key: "settings",
    eyebrow: "System configuration",
    title: "Settings",
    description:
      "Business profile, store details, currency, brand settings, categories, product segments, payment methods, orders, inventory, language, appearance, and system information.",
    primaryAction: "Save draft",
    secondaryAction: "System information",
    notice:
      "Settings forms are UI-only. Real settings must be saved through backend validation and audit logging.",
    tabs: [
      "Business profile",
      "Store details",
      "Currency",
      "Brand settings",
      "Categories",
      "Product segments",
      "Payment methods",
      "Order settings",
      "Inventory settings",
      "Staff settings",
      "Language",
      "Appearance",
      "System info",
    ],
    metrics: [
      {
        label: "Base currency",
        value: "MMK",
        helper: "Display currency",
        tone: "success",
      },
      {
        label: "Languages",
        value: "EN / MY",
        helper: "English and Myanmar",
        tone: "info",
      },
      {
        label: "Payment methods",
        value: "4",
        helper: "Cash, bank transfer, mobile, other",
        tone: "neutral",
      },
      {
        label: "Theme modes",
        value: "3",
        helper: "Light, dark, system",
        tone: "neutral",
      },
    ],
    records: [
      {
        id: "SET-BIZ",
        title: "Scentora by Zeus",
        subtitle: "Business profile",
        status: "Draft UI",
        tone: "info",
        metadata: ["Brand identity", "Store details", "Logo placeholder"],
      },
      {
        id: "SET-CUR",
        title: "Currency settings",
        subtitle: "MMK base currency",
        status: "Configured preview",
        tone: "success",
        metadata: ["Foreign: USD, THB, SGD, CNY, EUR", "FX approval required", "Display formatting"],
      },
      {
        id: "SET-INV",
        title: "Inventory settings",
        subtitle: "Thresholds and locations",
        status: "Needs backend",
        tone: "warning",
        metadata: ["Low-stock thresholds", "Locations", "Adjustment controls"],
      },
    ],
    workflow: [
      {
        title: "Language",
        body: "English and Myanmar preference exists in current providers and remains local preference-aware.",
        status: "Existing",
      },
      {
        title: "Appearance",
        body: "Light, dark, and system theme switching remains supported.",
        status: "Existing",
      },
      {
        title: "System information",
        body: "System status can expose safe version/build metadata only, not secrets.",
        status: "Safe display",
      },
    ],
    safeguards: commonSafeguards,
  },
};