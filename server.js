// HostelPlate server. Run: node server.js  (no packages needed)
// Phones on the same Wi-Fi can then open the address it prints.
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const vm = require("vm");
const PORT = process.env.PORT || 8000, DB = path.join(process.env.DATA_DIR || __dirname, "data.json");
const DAY = 86400000;
// The menu is read from data.js so the server checks prices and item ids itself.
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "data.js"), "utf8"), sandbox);
const CATALOG = new Set(sandbox.window.RESTAURANTS.flatMap(r => r.items.map(i => i.id)));
const tries = {}; // failed logins per email
const db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : { accounts: {}, sessions: {}, groups: {} };
for (const [t, v] of Object.entries(db.sessions)) if (!v.at || Date.now() - v.at > 30 * DAY) delete db.sessions[t];
for (const [k, v] of Object.entries(db.groups)) if (Date.now() - (v.group.created || 0) > 7 * DAY) delete db.groups[k];
const save = () => fs.writeFileSync(DB, JSON.stringify(db));
const rid = () => crypto.randomBytes(10).toString("hex");
// Only these files are public. data.json is never served.
const FILES = { "/": "index.html", "/index.html": "index.html", "/styles.css": "styles.css", "/config.js": "config.js", "/data.js": "data.js", "/store.js": "store.js", "/app.js": "app.js", "/qrcode.js": "qrcode.js" };
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const lan = () => Object.entries(os.networkInterfaces()).filter(([n]) => !/virtual|vethernet|vmware|docker|wsl/i.test(n))
  .flatMap(([, l]) => l).find(a => a.family === "IPv4" && !a.internal)?.address;
const address = () => (lan() ? `http://${lan()}:${PORT}/` : null);
const fail = (code, msg) => { throw Object.assign(new Error(msg), { code }); };

function api(method, parts, body, user) {
  const [what, id, sub, who] = parts;
  if (what === "ping") return { ok: true, address: address() };
  if (what === "signup" || what === "login") {
    const email = String(body.email || "").trim().toLowerCase(), pw = String(body.password || "");
    let a = Object.hasOwn(db.accounts, email) ? db.accounts[email] : null;
    const hash = salt => crypto.scryptSync(pw, salt, 32).toString("hex");
    if (what === "signup") {
      if (a) fail(400, "That email already has an account. Log in instead.");
      if (!/^\S+@\S+$/.test(email) || pw.length < 6 || !body.name) fail(400, "Enter a name, email and 6+ character password.");
      const salt = rid();
      a = db.accounts[email] = { uid: rid(), name: String(body.name).slice(0, 20), email, salt, hash: hash(salt) };
    } else {
      const t = tries[email] = (tries[email] || []).filter(x => Date.now() - x < 15 * 60000);
      if (t.length >= 8) fail(429, "Too many attempts. Try again in 15 minutes.");
      if (!a || a.hash !== hash(a.salt)) { t.push(Date.now()); fail(400, "Wrong email or password."); }
      delete tries[email];
    }
    const token = rid();
    db.sessions[token] = { uid: a.uid, name: a.name, email, at: Date.now() };
    save();
    const { at, ...pub } = db.sessions[token];
    return { token, user: pub };
  }
  if (!user) fail(401, "Please log in again.");
  if (what !== "group") fail(404, "Not found");
  if (method === "POST" && !id) {
    const gid = rid();
    const cutoff = Number(body.cutoff);
    if (!Number.isFinite(cutoff) || cutoff < Date.now() || cutoff > Date.now() + 12 * 3600000) fail(400, "Pick a closing time within the next 12 hours.");
    db.groups[gid] = { group: { stage: "open", cutoff, host: user.uid, created: Date.now() }, members: {} };
    save();
    return { id: gid };
  }
  const g = Object.hasOwn(db.groups, id) ? db.groups[id] : null;
  if (!g) fail(404, "Group not found");
  if (method === "GET") return g;
  const isHost = g.group.host === user.uid;
  if (!sub) { // organiser moves the order along
    if (!isHost || !["placed", "preparing", "onway", "delivered", "cancelled"].includes(body.stage)) fail(403, "Not allowed");
    g.group.stage = body.stage;
  } else {
    if (sub !== "member" || !/^[a-f0-9]{20}$/.test(who)) fail(400, "Bad request");
    const m = g.members[who], isOpen = g.group.stage === "open";
    if (isHost && m && isOpen && body.status === "confirmed" && Object.keys(body).length === 1) m.status = "confirmed";
    else {
      if (who !== user.uid || !isOpen || Date.now() >= g.group.cutoff || m?.status === "confirmed") fail(403, "This order is locked.");
      const next = { name: user.name, items: {}, status: "choosing", backup: "refund", ...m };
      if (body.items && next.status === "choosing") {
        const clean = {};
        for (const [k, q] of Object.entries(body.items)) {
          if (!CATALOG.has(k) || !Number.isInteger(q) || q < 0 || q > 9) fail(400, "That item is not on the menu.");
          if (q) clean[k] = q;
        }
        next.items = clean;
      }
      if (!m && Object.keys(g.members).length >= 12) fail(400, "This group is full.");
      if (typeof body.name === "string") next.name = body.name.slice(0, 20);
      if (["choosing", "paid"].includes(body.status)) next.status = body.status;
      if (["refund", "fee"].includes(body.backup)) next.backup = body.backup;
      g.members[who] = next;
    }
  }
  save();
  return g;
}

http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  const send = (code, type, data) => { res.writeHead(code, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" }); res.end(data); };
  if (url === "/healthz") return send(200, "text/plain", "ok");
  if (!url.startsWith("/api/")) {
    if (!Object.hasOwn(FILES, url)) return send(404, "text/plain", "Not found");
    return send(200, TYPES[path.extname(FILES[url])], fs.readFileSync(path.join(__dirname, FILES[url])));
  }
  let raw = "";
  req.on("data", c => { raw += c; if (raw.length > 20000) req.destroy(); });
  req.on("end", () => {
    try {
      const tok = (req.headers.authorization || "").replace("Bearer ", "");
      const user = Object.hasOwn(db.sessions, tok) ? db.sessions[tok] : null;
      send(200, "application/json", JSON.stringify(api(req.method, url.slice(5).split("/"), raw ? JSON.parse(raw) : {}, user)));
    } catch (e) { send(e.code || 400, "application/json", JSON.stringify({ error: e.message })); }
  });
}).listen(PORT, "0.0.0.0", () => {
  console.log(`\nHostelPlate is running.\n  This computer: http://localhost:${PORT}/\n  Phones on the same Wi-Fi: ${address() || "no network found"}\nKeep this window open. Press Ctrl+C to stop.\n`);
});
