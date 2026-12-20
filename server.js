import express from "express";
import session from "express-session";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = express();
const menuFilePath = fileURLToPath(new URL("./public/yamie.json", import.meta.url));
let menuWriteQueue = Promise.resolve();
app.use(express.json());
app.use(express.static("public"));

app.use(
  session({
    name: "yamie.sid",
    secret: process.env.SESSION_SECRET || "vervang-dit-door-een-lange-random-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

// Voorbeeld in-memory store (vervang door SQL/MariaDB/Postgres)
const users = [];
const SALT_ROUNDS = 12;

// Seed één eigenaar-account bij opstarten (wachtwoord uit env)
async function seedOwner() {
  const email = "owner@yamie.nl";
  if (!users.some((u) => u.email === email)) {
    const initialPass = process.env.OWNER_INIT_PASSWORD || crypto.randomBytes(12).toString("hex");
    users.push({
      id: crypto.randomUUID(),
      email,
      role: "owner",
      passwordHash: await bcrypt.hash(initialPass, SALT_ROUNDS),
      mustChangePassword: true,
    });
    if (!process.env.OWNER_INIT_PASSWORD) {
      console.log("Eerste eigenaar-wachtwoord (eenmalig):", initialPass);
    }
  }
}
await seedOwner();

function requireRole(...roles) {
  return (req, res, next) => {
    const user = req.session?.user;
    if (!user) return res.status(401).json({ error: "Niet ingelogd" });
    if (!roles.includes(user.role)) return res.status(403).json({ error: "Geen toegang" });
    next();
  };
}

function isValidMenu(menu) {
  if (
    !menu ||
    typeof menu !== "object" ||
    Array.isArray(menu) ||
    !menu.restaurant ||
    typeof menu.restaurant !== "object" ||
    Array.isArray(menu.restaurant) ||
    typeof menu.currency !== "string" ||
    !Array.isArray(menu.categories)
  ) {
    return false;
  }

  const categoryNames = menu.categories.map((category) =>
    typeof category?.name === "string" ? category.name.trim().toLocaleLowerCase("nl") : ""
  );
  if (categoryNames.some((name) => !name || name.length > 80) ||
      new Set(categoryNames).size !== categoryNames.length) {
    return false;
  }

  return menu.categories.every((category) =>
    Array.isArray(category.items) &&
    category.items.every((item) =>
      typeof item?.name === "string" &&
      item.name.trim().length > 0 &&
      item.name.length <= 120 &&
      typeof item.price === "number" &&
      Number.isFinite(item.price) &&
      item.price >= 0 &&
      (item.price_display === undefined || typeof item.price_display === "string") &&
      (item.description === undefined ||
        (typeof item.description === "string" && item.description.length <= 500)) &&
      (item.image_url === undefined ||
        (typeof item.image_url === "string" &&
          item.image_url.length <= 2048 &&
          (!item.image_url || /^(https?:\/\/|\/)/i.test(item.image_url))))
    )
  );
}

app.get("/api/menu", async (_req, res) => {
  try {
    const menu = JSON.parse(await readFile(menuFilePath, "utf8"));
    res.set("Cache-Control", "no-store");
    res.json(menu);
  } catch (error) {
    console.error("Menu laden mislukt:", error);
    res.status(500).json({ error: "Het menu kon niet worden geladen" });
  }
});

app.put("/api/menu", requireRole("owner"), async (req, res) => {
  const menu = req.body;
  if (!isValidMenu(menu)) {
    return res.status(400).json({ error: "Het menu bevat ongeldige categorieën of gerechten" });
  }

  try {
    const writeOperation = menuWriteQueue.then(() =>
      writeFile(menuFilePath, `${JSON.stringify(menu, null, 2)}\n`, "utf8")
    );
    menuWriteQueue = writeOperation.catch(() => {});
    await writeOperation;
    res.json(menu);
  } catch (error) {
    console.error("Menu opslaan mislukt:", error);
    res.status(500).json({ error: "Het menu kon niet worden opgeslagen" });
  }
});

// 1. Klant maakt zelf een account aan
app.post("/api/auth/register", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email || password.length < 8) {
    return res.status(400).json({ error: "Ongeldig e-mailadres of wachtwoord (min. 8 tekens)" });
  }
  if (users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "E-mailadres is al in gebruik" });
  }

  const user = {
    id: crypto.randomUUID(),
    email,
    role: "customer",
    passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
    mustChangePassword: false,
  };
  users.push(user);

  req.session.user = { id: user.id, email: user.email, role: user.role };
  res.status(201).json({ id: user.id, email: user.email, role: user.role });
});

// 2. Inloggen (klant, eigenaar, keuken, bezorger)
app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  const user = users.find((u) => u.email === email);
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!ok) {
    return res.status(401).json({ error: "Onjuiste inloggegevens" });
  }

  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Sessie-fout" });
    req.session.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    };
    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    });
  });
});

// 3. Alleen de eigenaar maakt accounts voor keuken en bezorgers
app.post("/api/staff", requireRole("owner"), async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const role = req.body.role;
  const tempPassword = String(req.body.password || "");

  if (!["kitchen", "courier"].includes(role)) {
    return res.status(400).json({ error: "Rol moet 'kitchen' of 'courier' zijn" });
  }
  if (!email || tempPassword.length < 8) {
    return res.status(400).json({ error: "Ongeldig e-mailadres of tijdelijk wachtwoord" });
  }
  if (users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "Account bestaat al" });
  }

  const staffUser = {
    id: crypto.randomUUID(),
    email,
    role,
    passwordHash: await bcrypt.hash(tempPassword, SALT_ROUNDS),
    mustChangePassword: true,
  };
  users.push(staffUser);

  res.status(201).json({ id: staffUser.id, email: staffUser.email, role: staffUser.role });
});

// 4. Huidige gebruiker & uitloggen
app.get("/api/auth/me", (req, res) => {
  if (!req.session?.user) return res.status(401).json({ error: "Niet ingelogd" });
  res.json(req.session.user);
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Auth server draait op http://localhost:${port}`));

async function login(email, password) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Inloggen mislukt");

  const routes = {
    owner: "/owner.html",
    kitchen: "/kitchen.html",
    courier: "/courier.html",
    customer: "/index.html",
  };
  window.location.href = routes[data.role] || "/index.html";
}

const orders = [];
const ALLOWED_STATUSES = [
  "received",
  "preparing",
  "ready_for_pickup",
  "out_for_delivery",
  "delivered",
];

// Klant plaatst bestelling (ook handig om straks vanaf index.html te testen)
app.post("/api/orders", requireRole("customer", "owner"), (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const address = String(req.body.address || "").trim();

  if (items.length === 0) {
    return res.status(400).json({ error: "Bestelling moet minimaal 1 item bevatten" });
  }

  const order = {
    id: crypto.randomUUID().slice(0, 8),
    customerEmail: req.session.user.email,
    address: address || "Brisselkerkstraat 17H (afhalen)",
    items,
    status: "received",
    createdAt: new Date().toISOString(),
  };

  orders.unshift(order);
  res.status(201).json(order);
});

// Orders ophalen (gefilterd op rol)
app.get("/api/orders", requireRole("owner", "kitchen", "courier"), (req, res) => {
  const role = req.session.user.role;

  if (role === "kitchen") {
    return res.json(
      orders.filter((o) => ["received", "preparing", "ready_for_pickup"].includes(o.status))
    );
  }
  if (role === "courier") {
    return res.json(
      orders.filter((o) => ["ready_for_pickup", "out_for_delivery", "delivered"].includes(o.status))
    );
  }
  res.json(orders);
});

// Status updaten met rolcontrole
app.patch("/api/orders/:id/status", requireRole("owner", "kitchen", "courier"), (req, res) => {
  const order = orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order niet gevonden" });

  const nextStatus = req.body.status;
  const role = req.session.user.role;

  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: "Ongeldige status" });
  }

  const roleTransitions = {
    kitchen: ["preparing", "ready_for_pickup"],
    courier: ["out_for_delivery", "delivered"],
    owner: ALLOWED_STATUSES,
  };

  if (!roleTransitions[role]?.includes(nextStatus)) {
    return res.status(403).json({ error: "Deze rol mag die status niet instellen" });
  }

  order.status = nextStatus;
  res.json(order);
});