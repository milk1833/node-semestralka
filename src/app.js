import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import ejs from "ejs";
import { eq, isNull } from "drizzle-orm";
import { todosTable } from "./schema.js";
import { createUser, getUserByToken, loginUser } from "./users.js";

export function createApp(db, onDataChange = async () => {}) {
  const app = new Hono();

  // Middleware – při každém požadavku zjistí přihlášeného uživatele
  app.use(async (c, next) => {
    const token = getCookie(c, "token");
    const user = token ? await getUserByToken(db, token) : null;
    c.set("user", user);
    await next();
  });

  async function render404(c, message = "Požadovaná stránka neexistuje.") {
    const html = await ejs.renderFile("views/404.html", { message });
    c.status(404);
    return c.html(html);
  }

  // Hlavní stránka – zobrazí todos aktuálního uživatele
  app.get("/", async (c) => {
    try {
      const user = c.get("user");

      // Přihlášený uživatel vidí svoje todos, nepřihlášený vidí anonymní
      const todos = user
        ? await db.select().from(todosTable).where(eq(todosTable.userId, user.id)).all()
        : await db.select().from(todosTable).where(isNull(todosTable.userId)).all();

      const html = await ejs.renderFile("views/index.html", {
        title: "Moje Todo aplikace",
        todos,
        user,
      });
      return c.html(html);
    } catch (err) {
      console.error("Chyba na hlavní stránce:", err);
      return c.text(`Chyba: ${err.message}`, 500);
    }
  });

  // Detail toda
  app.get("/todo/:id", async (c) => {
    try {
      const id = Number(c.req.param("id"));
      const user = c.get("user");

      const todo = await db
        .select()
        .from(todosTable)
        .where(eq(todosTable.id, id))
        .get();

      if (!todo) return render404(c, "Požadovaný úkol nebyl nalezen.");

      const html = await ejs.renderFile("views/todo-detail.html", { todo, user });
      return c.html(html);
    } catch (err) {
      console.error("Chyba v detail route:", err);
      return c.text(`Chyba: ${err.message}`, 500);
    }
  });

  // Přidání toda – svázané s uživatelem pokud je přihlášen
  app.post("/add-todo", async (c) => {
    const form = await c.req.formData();
    const title = form.get("title");
    if (!title || typeof title !== "string" || title.trim() === "") {
      return c.redirect("/");
    }
    const user = c.get("user");
    await db.insert(todosTable).values({
      title: title.trim(),
      done: false,
      priority: "normal",
      userId: user ? user.id : null,
    });
    await onDataChange();
    return c.redirect("/");
  });

  // Úprava toda
  app.post("/update-todo/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const form = await c.req.formData();
    const title = form.get("title");
    const priority = form.get("priority");

    if (!title || typeof title !== "string" || title.trim() === "") {
      return c.redirect(`/todo/${id}`);
    }

    const validPriorities = ["low", "normal", "high"];
    const safePriority = validPriorities.includes(priority) ? priority : "normal";

    await db
      .update(todosTable)
      .set({ title: title.trim(), priority: safePriority })
      .where(eq(todosTable.id, id));

    await onDataChange();
    return c.redirect(`/todo/${id}`);
  });

  // Toggle hotovo/nehotovo
  app.get("/toggle-todo/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const todo = await db
      .select()
      .from(todosTable)
      .where(eq(todosTable.id, id))
      .get();
    if (!todo) return render404(c, "Požadovaný úkol nebyl nalezen.");
    await db
      .update(todosTable)
      .set({ done: !todo.done })
      .where(eq(todosTable.id, id));
    await onDataChange();
    return c.redirect("/");
  });

  // Smazání toda
  app.get("/remove-todo/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const todo = await db
      .select()
      .from(todosTable)
      .where(eq(todosTable.id, id))
      .get();
    if (!todo) return render404(c, "Požadovaný úkol nebyl nalezen.");
    await db.delete(todosTable).where(eq(todosTable.id, id));
    await onDataChange();
    return c.redirect("/");
  });

  // Registrace – formulář
  app.get("/register", async (c) => {
    const html = await ejs.renderFile("views/register.html", { error: null });
    return c.html(html);
  });

  // Registrace – zpracování formuláře
  app.post("/register", async (c) => {
    const form = await c.req.formData();
    const email = form.get("email");
    const name = form.get("name");
    const password = form.get("password");

    if (!email || !name || !password) {
      const html = await ejs.renderFile("views/register.html", {
        error: "Vyplň všechna pole.",
      });
      return c.html(html);
    }

    try {
      const user = await createUser(db, email, name, password);
      setCookie(c, "token", user.token, { httpOnly: true });
      return c.redirect("/");
    } catch (err) {
      const html = await ejs.renderFile("views/register.html", {
        error: "Tento email je již registrován.",
      });
      return c.html(html);
    }
  });

  // Přihlášení – formulář
  app.get("/login", async (c) => {
    const html = await ejs.renderFile("views/login.html", { error: null });
    return c.html(html);
  });

  // Přihlášení – zpracování formuláře
  app.post("/login", async (c) => {
    const form = await c.req.formData();
    const email = form.get("email");
    const password = form.get("password");

    const user = await loginUser(db, email, password);

    if (!user) {
      const html = await ejs.renderFile("views/login.html", {
        error: "Špatný email nebo heslo.",
      });
      return c.html(html);
    }

    setCookie(c, "token", user.token, { httpOnly: true });
    return c.redirect("/");
  });

  // Odhlášení
  app.get("/logout", (c) => {
    deleteCookie(c, "token");
    return c.redirect("/");
  });

  // 404
  app.notFound((c) => {
    return render404(c, "Tato adresa v aplikaci neexistuje.");
  });

  return app;
}