"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createServerSupabaseClient } from "@/modules/access/server/supabase-server";

const signInSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(1024),
  next: z.string().startsWith("/").max(2048).optional(),
});

export async function signIn(formData: FormData): Promise<void> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") || undefined,
    password: formData.get("password"),
  });

  if (!parsed.success) {
    redirect("/sign-in?error=invalid");
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    redirect("/sign-in?error=invalid");
  }

  redirect(parsed.data.next && !parsed.data.next.startsWith("//") ? parsed.data.next : "/app");
}
