/** Deterministic synthetic fixtures. They are not real staff or customer identifiers. */
export const fixtures = {
  organizationA: "00000000-0000-4000-8000-0000000000a1",
  organizationB: "00000000-0000-4000-8000-0000000000b1",
  userA: "10000000-0000-4000-8000-0000000000a1",
  userB: "10000000-0000-4000-8000-0000000000b1",
  inactiveUser: "10000000-0000-4000-8000-0000000000c1",
  tenantRecordA: "20000000-0000-4000-8000-0000000000a1",
  tenantRecordB: "20000000-0000-4000-8000-0000000000b1",
} as const;

export const roles = {
  app: "scentora_o013_app",
  runtime: "scentora_o013_runtime",
  untrusted: "scentora_o013_untrusted",
} as const;
