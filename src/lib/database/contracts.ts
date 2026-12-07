import type { TenantContext } from "@/modules/access/domain/tenant-context";

/**
 * The only context a future direct-PostgreSQL adapter may receive from a
 * server command. It is derived from verified identity and membership; it is
 * never populated directly from request input.
 */
export type TrustedDatabaseContext = Readonly<
  TenantContext & {
    requestId: string;
  }
>;

/**
 * Database access is intentionally expressed as a server-side transaction
 * contract. A direct Drizzle connection does not inherit a Supabase JWT or
 * Data API RLS context. The concrete adapter remains gated on O-013 evidence.
 */
export interface DatabaseGateway {
  transaction<T>(
    context: TrustedDatabaseContext,
    operation: (transaction: DatabaseTransaction) => Promise<T>,
  ): Promise<T>;
}

export interface DatabaseTransaction {
  readonly requestId: string;
}
