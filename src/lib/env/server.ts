import "server-only";

import {
  parseApplicationEnvironment,
  parseDatabaseEnvironment,
  parseSupabaseEnvironment,
} from "@/lib/env/schema";

export function getServerEnvironment() {
  return parseApplicationEnvironment(process.env);
}

export function getServerDatabaseEnvironment() {
  return parseDatabaseEnvironment(process.env);
}

export function getServerSupabaseEnvironment() {
  return parseSupabaseEnvironment(process.env);
}
