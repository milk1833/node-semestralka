import { Hono } from "hono";

import { serve } from "@hono/node-server";

import ejs from "ejs";

import { drizzle } from "drizzle-orm/libsql";

import { eq } from "drizzle-orm";

import { todosTable } from "./src/schema.js";
 
const app = new Hono();
 
const db = drizzle({

  connection: "file:db.sqlite",

  logger: true,

});
 
async function render404(c, message = "Požadovaná stránka neexistuje.") {

  const html = await ejs.renderFile("views/404.html", { message });

  c.status(404);

  return c.html(html);

}
 
app.get("/", async (c) => {

  try {

    const todos = await db.select().from(todosTable).all();
 
    const html = await ejs.renderFile("views/index.html", {

      title: "Moje Todo aplikace",

      todos,

    });
 
    return c.html(html);

  } catch (err) {

    console.error("Chyba na hlavní stránce:", err);

    return c.text(`Chyba na hlavní stránce: ${err.message}`, 500);

  }

});
 
app.get("/todo/:id", async (c) => {

  try {

    const id = Number(c.req.param("id"));
 
    const todo = await db

      .select()

      .from(todosTable)

      .where(eq(todosTable.id, id))

      .get();
 
    if (!todo) {

      return render404(c, "Požadovaný úkol nebyl nalezen.");

    }
 
    const html = await ejs.renderFile("views/todo-detail.html", {

      todo,

    });
 
    return c.html(html);

  } catch (err) {

    console.error("Chyba v detail route:", err);

    return c.text(`Chyba v detail route: ${err.message}`, 500);

  }

});
 
app.post("/add-todo", async (c) => {

  const form = await c.req.formData();

  const title = form.get("title");
 
  if (!title || typeof title !== "string" || title.trim() === "") {

    return c.redirect("/");

  }
 
  await db.insert(todosTable).values({

    title: title.trim(),

    done: false,

  });
 
  return c.redirect("/");

});
 
app.post("/update-todo/:id", async (c) => {

  const id = Number(c.req.param("id"));
 
  const form = await c.req.formData();

  const title = form.get("title");
 
  if (!title || typeof title !== "string" || title.trim() === "") {

    return c.redirect(`/todo/${id}`);

  }
 
  await db

    .update(todosTable)

    .set({ title: title.trim() })

    .where(eq(todosTable.id, id));
 
  return c.redirect(`/todo/${id}`);

});
 
app.get("/toggle-todo/:id", async (c) => {

  const id = Number(c.req.param("id"));
 
  const todo = await db

    .select()

    .from(todosTable)

    .where(eq(todosTable.id, id))

    .get();
 
  if (!todo) {

    return render404(c, "Požadovaný úkol nebyl nalezen.");

  }
 
  await db

    .update(todosTable)

    .set({ done: !todo.done })

    .where(eq(todosTable.id, id));
 
  return c.redirect("/");

});
 
app.get("/remove-todo/:id", async (c) => {

  const id = Number(c.req.param("id"));
 
  const todo = await db

    .select()

    .from(todosTable)

    .where(eq(todosTable.id, id))

    .get();
 
  if (!todo) {

    return render404(c, "Požadovaný úkol nebyl nalezen.");

  }
 
  await db.delete(todosTable).where(eq(todosTable.id, id));
 
  return c.redirect("/");

});
 
app.notFound((c) => {

  return render404(c, "Tato adresa v aplikaci neexistuje.");

});
 
serve({

  fetch: app.fetch,

  port: 3000,

});
 
console.log("Server běží na http://localhost:3000");
 