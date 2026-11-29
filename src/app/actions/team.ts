"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formToObject, safeAction } from "@/lib/action";
import { assertUser, audit } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { db } from "@/lib/db";

const userSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.email().max(200).transform((v) => v.toLowerCase()),
  role: z.enum(ROLES),
  password: z.string().min(10).max(200),
});

export async function createUser(fd: FormData) {
  return safeAction(async () => {
    const actor = await assertUser(["OWNER", "MANAGER"]);
    const data = userSchema.parse(formToObject(fd));
    if (data.role === "OWNER" && actor.role !== "OWNER") throw new Error("FORBIDDEN");
    if (await db.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
      throw new z.ZodError([{ code: "custom", path: ["email"], message: "Email already in use", input: data.email }]);
    }
    const user = await db.user.create({
      data: { name: data.name, email: data.email, role: data.role, passwordHash: await bcrypt.hash(data.password, 12) },
    });
    await audit(actor.id, "CREATE", "User", user.id);
    revalidatePath("/team");
  });
}

export async function setUserActive(userId: string, active: boolean) {
  return safeAction(async () => {
    const actor = await assertUser(["OWNER", "MANAGER"]);
    const target = await db.user.findUnique({ where: { id: z.string().min(1).max(40).parse(userId) }, select: { role: true } });
    if (!target) throw new Error("NOT_FOUND");
    if (userId === actor.id || (target.role === "OWNER" && actor.role !== "OWNER")) throw new Error("FORBIDDEN");
    await db.user.update({ where: { id: userId }, data: { active: z.boolean().parse(active) } });
    await audit(actor.id, active ? "ACTIVATE" : "DEACTIVATE", "User", userId);
    revalidatePath("/team");
  });
}

export async function setUserRole(userId: string, role: string) {
  return safeAction(async () => {
    const actor = await assertUser(["OWNER"]);
    if (userId === actor.id) throw new Error("FORBIDDEN");
    await db.user.update({ where: { id: z.string().min(1).max(40).parse(userId) }, data: { role: z.enum(ROLES).parse(role) } });
    await audit(actor.id, "ROLE_CHANGE", "User", userId);
    revalidatePath("/team");
  });
}
