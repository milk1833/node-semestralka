import { serve } from "@hono/node-server";
import { WebSocketServer } from "ws";
import { createApp } from "./src/app.js";
import { db } from "./src/db.js";
import ejs from "ejs";
import { todosTable } from "./src/schema.js";

// Seznam všech připojených WebSocket klientů
const webSockets = new Set();

// Pošle aktuální seznam todos všem klientům
const sendTodosToAll = async () => {
  try {
    const todos = await db.select().from(todosTable).all();
    const html = await ejs.renderFile("views/_todos.html", { todos });
    const message = JSON.stringify({ type: "todos", html });
    for (const ws of webSockets) {
      if (ws.readyState === 1) {
        ws.send(message);
      }
    }
  } catch (err) {
    console.error("Chyba při odesílání přes WebSocket:", err);
  }
};

// Vytvoříme aplikaci s produkční databází a WebSocket notifikacemi
const app = createApp(db, sendTodosToAll);

// Spuštění HTTP serveru
const server = serve({
  fetch: app.fetch,
  port: 3000,
});

// Spuštění WebSocket serveru na stejném portu
const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  webSockets.add(ws);
  console.log("Nové WS spojení, celkem:", webSockets.size);

  ws.on("close", () => {
    webSockets.delete(ws);
    console.log("WS spojení ukončeno, celkem:", webSockets.size);
  });

  ws.on("error", (err) => {
    console.error("WS chyba:", err);
    webSockets.delete(ws);
  });
});

console.log("Server běží na http://localhost:3000");