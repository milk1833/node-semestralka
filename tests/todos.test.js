import test from "ava";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { eq } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { todosTable } from "../src/schema.js";

// Vytvoříme testovací databázi v paměti (nesahá na db.sqlite)
const db = drizzle({ connection: ":memory:" });
const app = createApp(db);

// Před všemi testy spustíme migrace (vytvoří tabulky)
test.before(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
});

// Před každým testem smažeme všechna data pro čistý stav
test.beforeEach(async () => {
  await db.delete(todosTable);
});

// Test 1: Hlavní stránka vrátí 200
test.serial("GET / vrátí status 200", async (t) => {
  const res = await app.request("/");
  t.is(res.status, 200);
});

// Test 2: Hlavní stránka obsahuje název aplikace
test.serial("GET / obsahuje název aplikace", async (t) => {
  const res = await app.request("/");
  const text = await res.text();
  t.assert(text.includes("Moje Todo aplikace"));
});

// Test 3: Přidání nového toda
test.serial("POST /add-todo přidá todo do databáze", async (t) => {
  const res = await app.request("/add-todo", {
    method: "POST",
    body: new URLSearchParams({ title: "Testovací úkol" }),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  // Server přesměruje na hlavní stránku
  t.is(res.status, 302);

  // Ověříme že todo je v databázi
  const todos = await db.select().from(todosTable).all();
  t.is(todos.length, 1);
  t.is(todos[0].title, "Testovací úkol");
  t.is(todos[0].done, false);
});

// Test 4: Prázdný titulek se neuloží
test.serial("POST /add-todo s prázdným titulkem nepřidá todo", async (t) => {
  await app.request("/add-todo", {
    method: "POST",
    body: new URLSearchParams({ title: "" }),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  const todos = await db.select().from(todosTable).all();
  t.is(todos.length, 0);
});

// Test 5: Detail existujícího toda
test.serial("GET /todo/:id vrátí detail toda", async (t) => {
  // Vložíme todo přímo do databáze
  await db.insert(todosTable).values({
    title: "Úkol pro detail",
    done: false,
    priority: "normal",
  });
  const todos = await db.select().from(todosTable).all();
  const todo = todos[0];

  const res = await app.request(`/todo/${todo.id}`);
  t.is(res.status, 200);

  const text = await res.text();
  t.assert(text.includes("Úkol pro detail"));
});

// Test 6: Detail neexistujícího toda vrátí 404
test.serial("GET /todo/99999 vrátí 404", async (t) => {
  const res = await app.request("/todo/99999");
  t.is(res.status, 404);
});

// Test 7: Toggle stavu toda
test.serial("GET /toggle-todo/:id přepne stav na hotovo", async (t) => {
  await db.insert(todosTable).values({
    title: "Toggle test",
    done: false,
    priority: "normal",
  });
  const todos = await db.select().from(todosTable).all();
  const todo = todos[0];

  await app.request(`/toggle-todo/${todo.id}`);

  const updated = await db
    .select()
    .from(todosTable)
    .where(eq(todosTable.id, todo.id))
    .get();
  t.is(updated.done, true);
});

// Test 8: Smazání toda
test.serial("GET /remove-todo/:id smaže todo", async (t) => {
  await db.insert(todosTable).values({
    title: "Smazat mě",
    done: false,
    priority: "normal",
  });
  const todos = await db.select().from(todosTable).all();
  const todo = todos[0];

  await app.request(`/remove-todo/${todo.id}`);

  const remaining = await db.select().from(todosTable).all();
  t.is(remaining.length, 0);
});

// Test 9: Úprava názvu a priority toda
test.serial("POST /update-todo/:id aktualizuje název a prioritu", async (t) => {
  await db.insert(todosTable).values({
    title: "Původní název",
    done: false,
    priority: "normal",
  });
  const todos = await db.select().from(todosTable).all();
  const todo = todos[0];

  await app.request(`/update-todo/${todo.id}`, {
    method: "POST",
    body: new URLSearchParams({ title: "Nový název", priority: "high" }),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  const updated = await db
    .select()
    .from(todosTable)
    .where(eq(todosTable.id, todo.id))
    .get();
  t.is(updated.title, "Nový název");
  t.is(updated.priority, "high");
});

// Test 10: Neexistující URL vrátí 404
test.serial("GET /neexistuje vrátí 404", async (t) => {
  const res = await app.request("/neexistuje");
  t.is(res.status, 404);
});