# Todo aplikace – semestrální práce

Webová Todo aplikace postavená na Node.js.

## Technologie

- **Server:** Hono + Node.js
- **Databáze:** SQLite + Drizzle ORM
- **Šablony:** EJS
- **WebSockety:** ws
- **Testy:** ava

## Funkce

- Přidání, editace, smazání a označení úkolu jako hotového
- Priority úkolů (nízká / normální / vysoká)
- Registrace a přihlášení uživatelů (heslo hashováno pomocí pbkdf2)
- Každý uživatel vidí pouze svoje úkoly
- Realtime aktualizace přes WebSockety – změny se okamžitě propisují do všech otevřených oken
- Automatické testy (10 testů)

## Spuštění

Nainstaluj závislosti:
```
npm install
```

Vytvoř databázi:
```
npx drizzle-kit generate
npx drizzle-kit migrate
```

Spusť server:
```
npm run dev
```

Aplikace běží na [http://localhost:3000](http://localhost:3000)

## Testy

```
npm test
```
