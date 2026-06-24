import crypto from "crypto";
import { eq } from "drizzle-orm";
import { usersTable } from "./schema.js";

// Vytvoří nového uživatele s hashovaným heslem
export const createUser = async (db, email, name, password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, 100000, 64, "sha512")
    .toString("hex");
  const token = crypto.randomBytes(16).toString("hex");

  await db.insert(usersTable).values({ email, name, salt, hash, token });
  return await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .get();
};

// Najde uživatele podle tokenu uloženého v cookie
export const getUserByToken = async (db, token) => {
  if (!token) return null;
  return (
    (await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.token, token))
      .get()) || null
  );
};

// Přihlásí uživatele – ověří heslo a vrátí uživatele nebo null
export const loginUser = async (db, email, password) => {
  const user = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .get();
  if (!user) return null;

  const hash = crypto
    .pbkdf2Sync(password, user.salt, 100000, 64, "sha512")
    .toString("hex");
  if (hash !== user.hash) return null;

  return user;
};