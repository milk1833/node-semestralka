import { sqliteTable, int, text } from "drizzle-orm/sqlite-core";

export const usersTable = sqliteTable("users", {
  id: int().primaryKey({ autoIncrement: true }),
  email: text().notNull().unique(),
  name: text().notNull(),
  salt: text().notNull(),
  hash: text().notNull(),
  token: text().notNull().unique(),
});

export const todosTable = sqliteTable("todos", {
  id: int().primaryKey({ autoIncrement: true }),
  title: text().notNull(),
  done: int({ mode: "boolean" }).notNull().default(false),
  priority: text({ enum: ["low", "normal", "high"] }).notNull().default("normal"),
  userId: int("user_id"),
});