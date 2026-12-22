(async function () {
const $ = id => document.getElementById(id);
const R = window.RULES, CFG = window.CONFIG;
const ITEMS = {};
RESTAURANTS.forEach(r => r.items.forEach(i => (ITEMS[i.id] = { ...i, from: r.name })));
const STAGES = { open: "Group is open", placed: "Order placed", preparing: "Restaurants are cooking", onway: "On the way to the hostel gate", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT = { placed: "preparing", preparing: "onway", onway: "delivered" };

const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = n => "₹" + n;
const load = (k, d, s = localStorage) => { try { return JSON.parse(s.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v, s = localStorage) => s.setItem(k, JSON.stringify(v));

let store;
try { store = await makeStore(); }
catch (e) { $("screen").innerHTML = `<section class="card"><h2>Could not connect</h2><p>Check config.js and your internet, then reload.</p><p class="muted">${esc(e.message)}</p></section>`; return; }

const bkey = () => "budget:" + store.uid;
let authMode = "login", authError = "";
let gid = load("gid", null, sessionStorage), group = null, members = {}, stop = null;
let search = "", vegOnly = false, showPay = false, note = "";

// Totals are always worked out from the menu, never taken from stored numbers.
const total = m => Object.entries(m?.items || {}).reduce((t, [i, q]) => t + (ITEMS[i]?.price || 0) * q, 0);
const lines = m => Object.entries(m?.items || {}).filter(([i, q]) => ITEMS[i] && q > 0);
const me = () => members[store.uid];
const isHost = () => group && group.host === store.uid;
const open = () => group && group.stage === "open" && Date.now() < group.cutoff;
const confirmed = () => Object.values(members).filter(m => m.status === "confirmed");
const qualifiers = () => confirmed().filter(m => total(m) >= R.minSpend).length;

function budget() { return load(bkey(), { amount: 0, reserve: 0, spent: {} }); }
function left() { const b = budget(); return b.amount - Object.values(b.spent).reduce((a, n) => a + n, 0); }
function daysLeft() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1; }
function daily() { const b = budget(); return Math.max(0, Math.floor((left() - (daysLeft() > 7 ? b.reserve : 0)) / daysLeft())); }
// Count an order against the budget once the organiser confirms payment.
function syncSpend() {
  if (!gid || !group) return;
  const b = budget(), key = gid + ":" + store.uid, m = me();
  const amount = m?.status === "confirmed" && group.stage !== "cancelled" ? total(m) : 0;
  if ((b.spent[key] || 0) === amount) return;
  if (amount) b.spent[key] = amount; else delete b.spent[key];
  save(bkey(), b);
}

function connect(id) {
  stop?.(); gid = id; group = null; members = {}; showPay = false;
  save("gid", id, sessionStorage);
  if (id) stop = store.watch(id, (g, m, err) => {
    group = g; members = m; note = err ? "Could not load this group. Check the link and your database rules." : "";
    syncSpend(); draw();
  });
}

const card = (h, c = "") => `<section class="card ${c}">${h}</section>`;
const btn = (a, t, c = "", off = false, extra = "") => `<button type="button" class="${c}" data-a="${a}" ${off ? "disabled" : ""} ${extra}>${t}</button>`;
const row = (a, b) => `<div class="row"><div>${a}</div><b>${b}</b></div>`;
const nameBox = () => `<input id="name" maxlength="20" placeholder="Your name" aria-label="Your name" value="${esc(load("name", "", sessionStorage))}">`;

// Food picked before joining a group waits here, then moves into the group.
let cart = load("cart", {}, sessionStorage);
const picked = () => me() || { items: cart };
function canEdit() { return me() ? open() && me().status === "choosing" : true; }
function stepper(i) {
  const q = picked().items?.[i] || 0;
  return `<div class="step">${q ? btn("less:" + i, "−", "alt", !canEdit(), `aria-label="Remove ${esc(ITEMS[i].name)}"`) + `<b>${q}</b>` : ""}${btn("more:" + i, q ? "+" : "Add", "alt", !canEdit() || q >= 9, `aria-label="Add ${esc(ITEMS[i].name)}"`)}</div>`;
}
function cartBar() {
  const m = picked(), t = total(m);
  return t ? `<a class="bar" href="#/${me() ? "order" : "group"}"><span>${lines(m).reduce((n, [, q]) => n + q, 0)} items, ${rs(t)}</span><b>${me() ? "Go to Order" : "Start a group"}</b></a>` : "";
}
function startCard() {
  return card(`<h2>Start a group order</h2><p>Start a group, share the link and everyone adds their own food.</p>${nameBox()}
    <label for="mins">Orders close in</label><select id="mins"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="180">3 hours</option></select>${btn("create", "Start group order", "wide")}`);
}

function itemList(list) {
  return list.map(i => `<div class="row"><span class="food" aria-hidden="true">${i.emoji}</span><div class="grow"><span class="dot ${i.veg ? "veg" : "non"}" title="${i.veg ? "Veg" : "Non-veg"}"></span> ${esc(i.name)}<p class="muted">${rs(i.price)}${budget().amount && i.price <= daily() ? ", fits today's budget" : ""}</p></div>${stepper(i.id)}</div>`).join("");
}
function results() {
  const q = search.toLowerCase();
  const found = RESTAURANTS.map(r => ({ ...r, items: r.items.filter(i => (!vegOnly || i.veg) && (i.name + r.name + r.tag).toLowerCase().includes(q)) })).filter(r => r.items.length);
  return found.map(r => card(`<h2>${esc(r.name)}</h2><p class="muted">${esc(r.tag)}</p>${itemList(r.items)}`)).join("") || card("<p>No dishes match your search.</p>");
}
const noGroup = () => (note ? card(`<p class="note">${note}</p>`) : "") + startCard();
const memberCount = () => Object.values(members).length;

const screens = {
  menu() {
    return (!me() ? card("<p>Add your food now, then start or join a group.</p>") : canEdit() ? "" : card("<p>Your last order is locked, so the menu cannot be changed.</p>" + btn("leave", "Start a new order", "wide")))
      + `<input id="search" type="search" placeholder="Search dishes or restaurants" aria-label="Search dishes or restaurants" value="${esc(search)}">
      <label class="check"><input type="checkbox" id="veg" ${vegOnly ? "checked" : ""}> Veg only</label><div id="results" class="stack">${results()}</div>` + cartBar();
  },
  join() {
    if (!group) return card(`<h2>Joining</h2><p>${note || "Looking for this group. If nothing appears, check the link."}</p>`);
    if (me()) return screens.group();
    if (!open()) return card("<h2>This group is closed</h2><p>Ask your friend for a new link.</p>");
    return card(`<h2>Join the group order</h2><p>Add your own food and pay your own share.</p>${nameBox()}${btn("join", "Join group", "wide")}`);
  },
  group() {
    if (!gid || !group) return noGroup();
    const link = (store.base || location.href.split("#")[0]) + "#/join/" + gid;
    let out = "";
    if (open()) out += card(`<h2>Invite friends</h2><p class="link">${esc(link)}</p>${btn("copy", "Copy link", "alt wide")}<a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Join our food order: " + link)}">Share on WhatsApp</a>${store.server ? '<p class="muted">Friends must be on the same Wi-Fi as the organiser\'s computer.</p>' : ""}${store.local ? '<p class="muted">Test mode: open this link in a new tab on this computer.</p>' : ""}`);
    out += card(`<h2>Who ordered what (${memberCount()})</h2>` + Object.entries(members).map(([id, m]) => `<div class="row"><div class="grow"><b>${esc(m.name)}</b>${id === store.uid ? " (you)" : ""}<p class="muted">${lines(m).map(([i, q]) => `${q} × ${esc(ITEMS[i].name)}`).join(", ") || "Nothing yet"}</p></div><b>${rs(total(m))}</b></div>`).join("") + row("<b>Group total</b>", rs(Object.values(members).reduce((a, m) => a + total(m), 0))));
    if (!me() && open()) out += card(nameBox() + btn("join", "Join this group", "wide"));
    if (!open()) out += card(btn("leave", "Start a new group", "alt wide"));
    return out;
  },
  order() {
    if (!gid || !group) return card("<h2>No order yet</h2><p>Start a group order first.</p>" + btn("to:group", "Go to Group", "wide"));
    const mine = me(), t = total(mine), count = confirmed().length;
    const mins = Math.max(0, Math.ceil((group.cutoff - Date.now()) / 60000));
    const steps = ["open", "placed", "preparing", "onway", "delivered"], at = steps.indexOf(group.stage);
    let out = card(`<h2>${STAGES[group.stage]}</h2><p>${group.stage === "open" ? (mins ? `Closes in ${mins} min` : "Ordering time is over") : ""}</p>
      <ol class="track">${steps.map((s, i) => `<li class="${i <= at ? "on" : ""}">${STAGES[s]}</li>`).join("")}</ol>`);
    if (mine && group.stage === "open") {
      if (mine.status === "choosing") {
        out += card(`<h2>Your share: ${rs(t)}</h2>${t ? lines(mine).map(([i, q]) => row(`${q} × ${esc(ITEMS[i].name)}`, rs(ITEMS[i].price * q))).join("") : "<p>Add food from the Menu page.</p>"}
          <label for="backup">If fewer than ${R.deliveryMin} people pay</label><select id="backup" ${open() ? "" : "disabled"}><option value="refund">Refund me</option><option value="fee" ${mine.backup === "fee" ? "selected" : ""}>Deliver for ${rs(R.lowFee)} extra</option></select>
          ${btn("pay", "Pay with GPay (demo)", "wide", !t || !open())}${showPay && t && open() ? payBox(t) : ""}`);
      } else if (mine.status === "paid") out += card(`<p>Waiting for the organiser to check your payment of ${rs(t)}.</p>${btn("unpay", "I have not paid yet", "alt wide", !open())}`);
      else out += card(`<p>Your payment of ${rs(t)} is confirmed.</p>`);
    }
    out += card("<h2>Payments</h2>" + Object.entries(members).map(([id, m]) => {
      const state = { choosing: "Not paid", paid: "Says paid, waiting for organiser", confirmed: "Payment confirmed" }[m.status];
      return `<div class="row"><div class="grow"><b>${esc(m.name)}</b><p class="muted">${state}${isHost() ? (m.backup === "fee" ? ", will pay extra if under " : ", wants refund if under ") + R.deliveryMin : ""}</p>${isHost() && m.status === "paid" && group.stage === "open" ? btn("confirm:" + id, "Confirm payment received") : ""}</div><b>${rs(total(m))}</b></div>`;
    }).join(""));
    if (isHost() && group.stage === "open") out += card(`<h2>Organiser</h2><p>${count} confirmed.${count < R.deliveryMin ? ` Under ${R.deliveryMin}: refund those who asked, and collect ${rs(R.lowFee)} from the others before placing.` : ""}</p>
        ${btn("place", "Place order with restaurants", "wide", !count || Object.values(members).some(m => m.status === "paid"))}${btn("cancel", "Cancel group order", "alt wide")}`);
    if (isHost() && NEXT[group.stage]) out += card(btn("advance", "Update to: " + STAGES[NEXT[group.stage]], "wide"));
    if (group.stage === "cancelled") out += card("<p>Anyone who paid must be refunded by the organiser.</p>");
    if (group.stage === "delivered" || group.stage === "cancelled" || !open()) out += card(btn("leave", "Start a new group", "alt wide"));
    return out;
  },
  discount() {
    const n = group && group.stage !== "cancelled" ? qualifiers() : 0, on = n >= R.need;
    return card(`<p>${on ? "Discount unlocked" : "Discount locked"}</p><p class="big">${n} / ${R.need}</p><p>${on ? `${rs(R.cashback)} back for everyone who qualifies.` : `${R.need - n} more needed to unlock ${rs(R.cashback)} back each.`}</p><div class="seats" aria-hidden="true">${Array.from({ length: R.need }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>`, "hero")
      + card(`<h2>How to get it</h2><p>${R.need} or more people in one group.</p><p>Each pays at least ${rs(R.minSpend)}.</p><p>The organiser confirms each payment, then returns the cashback.</p>`)
      + (group ? card("<h2>Your group</h2>" + Object.values(members).map(m => row(esc(m.name), m.status !== "confirmed" ? "Not confirmed" : total(m) < R.minSpend ? "Below " + rs(R.minSpend) : on ? rs(R.cashback) + " due" : "Counted")).join("")) : "");
  },
  wallet() {
    const b = budget(), spent = Object.values(b.spent), u = store.auth.user();
    return card(`<h2>${esc(u.name)}</h2><p class="muted">${esc(u.email)}</p>${btn("logout", "Log out", "alt wide")}`) + card(`<p>You can spend today</p><p class="big">${rs(daily())}</p><p>${rs(left())} left, ${daysLeft()} days to go</p>`, "hero")
      + card(`<h2>Food budget</h2><label for="amount">Amount for this month (₹)</label><input id="amount" type="number" min="0" value="${b.amount}">
      <label for="reserve">Keep for the last week (₹)</label><input id="reserve" type="number" min="0" value="${b.reserve}">${btn("setbudget", "Save", "wide")}
      <p class="muted">This wallet tracks spending on this phone. It does not hold money.</p>`)
      + card("<h2>History</h2>" + (spent.length ? spent.map((n, i) => row("Group order " + (i + 1), rs(n))).join("") : '<p class="muted">Confirmed payments appear here.</p>') + btn("clear", "Start a new month", "alt wide"));
  }
};

// Demo payment only: the QR holds plain text, so no money can move.
function payBox(amount) {
  const q = qrcode(0, "M"); q.addData(`HostelPlate demo payment of Rs ${amount}. No money moves.`); q.make();
  return `<div class="pay"><div class="qr">${q.createSvgTag({ cellSize: 5, margin: 16 })}</div><p>GPay demo: <b>${rs(amount)}</b></p><p class="muted">Sample QR. No money moves.</p>${btn("paid", "Simulate payment", "wide")}</div>`;
}

const route = () => { const [, name = "menu", arg] = location.hash.split("/"); return [Object.hasOwn(screens, name) ? name : "menu", arg]; };
function loginScreen() {
  const up = authMode === "signup";
  return card(`<h2>${up ? "Create your account" : "Log in"}</h2><form id="auth">
    ${up ? '<label for="lname">Name</label><input id="lname" maxlength="20" autocomplete="name" required>' : ""}
    <label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
    <label for="password">Password</label><input id="password" type="password" minlength="6" autocomplete="${up ? "new-password" : "current-password"}" required>
    ${authError ? `<p class="note" role="alert">${esc(authError)}</p>` : ""}
    <button class="wide">${up ? "Sign up" : "Log in"}</button></form>
    ${btn("mode", up ? "I already have an account" : "New here? Sign up", "alt wide")}
    ${store.local ? '<p class="muted">Test mode: accounts stay in this browser. Do not use a real password.</p>' : ""}`);
}
function draw() {
  const [name, arg] = route(), active = document.activeElement?.id;
  // Keep what is being typed when live updates arrive.
  const typed = {}; document.querySelectorAll("#screen input[id]:not([type=checkbox]), #screen select[id]").forEach(e => (typed[e.id] = e.value));
  const user = store.auth.user();
  document.querySelector("nav").hidden = !user;
  $("screen").innerHTML = user ? screens[name](arg) : loginScreen();
  for (const [id, v] of Object.entries(typed)) if ($(id) && id !== "backup") $(id).value = v;
  if (active) $(active)?.focus({ preventScroll: true });
  document.querySelectorAll("nav a").forEach(a => a.hash === "#/" + name ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
}
function onRoute() {
  const [name, arg] = route();
  if (store.auth.user() && name === "join" && /^[a-z0-9]{20}$/.test(arg || "") && arg !== gid) connect(arg);
  draw(); scrollTo(0, 0);
}
const goto = p => { location.hash === "#/" + p ? draw() : (location.hash = "#/" + p); };
const newMember = name => ({ name, items: { ...cart }, status: "choosing", backup: "refund" });
const clearCart = () => { cart = {}; save("cart", cart, sessionStorage); };
function takeName() {
  const n = $("name").value.trim();
  if (!n) { $("name").focus(); return null; }
  save("name", n, sessionStorage); return n;
}

function enter() {
  authError = ""; save("name", store.auth.user().name, sessionStorage);
  $("screen").innerHTML = "";
  if (gid) connect(gid);
  onRoute();
}
async function act(cmd, v, el) {
  if (cmd === "mode") { authMode = authMode === "login" ? "signup" : "login"; authError = ""; return draw(); }
  if (cmd === "logout") { connect(null); await store.auth.logout(); clearCart(); authMode = "login"; authError = ""; $("screen").innerHTML = ""; return goto("menu"); }
  if (cmd === "to") return goto(v);
  if (cmd === "create") {
    const name = takeName(); if (!name) return;
    const id = await store.create({ stage: "open", cutoff: Date.now() + Number($("mins").value) * 60000 });
    await store.saveMember(id, store.uid, newMember(name)); clearCart();
    connect(id); return goto("group");
  }
  if (cmd === "join") { const name = takeName(); if (!name) return; await store.saveMember(gid, store.uid, newMember(name)); clearCart(); return goto("menu"); }
  if ((cmd === "more" || cmd === "less") && canEdit()) {
    const items = { ...picked().items }; items[v] = Math.max(0, (items[v] || 0) + (cmd === "more" ? 1 : -1));
    if (me()) return store.saveMember(gid, store.uid, { items });
    cart = items; save("cart", cart, sessionStorage); return draw();
  }
  if (cmd === "copy") {
    const box = document.querySelector(".link"), done = () => (el.textContent = "Copied");
    const old = () => { getSelection().selectAllChildren(box); document.execCommand("copy") ? done() : (el.textContent = "Press and hold the link to copy"); };
    return navigator.clipboard ? navigator.clipboard.writeText(box.textContent).then(done, old) : old();
  }
  if (cmd === "pay") { showPay = true; return draw(); }
  if (cmd === "paid") { showPay = false; return store.saveMember(gid, store.uid, { status: "paid" }); }
  if (cmd === "unpay") return store.saveMember(gid, store.uid, { status: "choosing" });
  if (cmd === "confirm") return store.saveMember(gid, v, { status: "confirmed" });
  if (cmd === "place") return store.saveGroup(gid, { stage: "placed" });
  if (cmd === "advance") return store.saveGroup(gid, { stage: NEXT[group.stage] });
  if (cmd === "cancel") return store.saveGroup(gid, { stage: "cancelled" });
  if (cmd === "leave") { connect(null); return goto("group"); }
  if (cmd === "setbudget") {
    const amount = Math.max(0, Math.floor(+$("amount").value || 0));
    save(bkey(), { ...budget(), amount, reserve: Math.min(amount, Math.max(0, Math.floor(+$("reserve").value || 0))) }); return draw();
  }
  if (cmd === "clear") { save(bkey(), { amount: 0, reserve: 0, spent: {} }); $("screen").innerHTML = ""; return draw(); }
}
document.addEventListener("click", e => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  const i = el.dataset.a.indexOf(":"), a = el.dataset.a;
  Promise.resolve(act(i < 0 ? a : a.slice(0, i), i < 0 ? "" : a.slice(i + 1), el))
    .catch(() => alert("That did not save. The group may be closed, or you are offline."));
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("email").value.trim().toLowerCase(), pw = $("password").value;
  try {
    if (authMode === "signup") {
      const name = $("lname").value.trim();
      if (!name) return $("lname").focus();
      await store.auth.signup(name, email, pw);
    } else await store.auth.login(email, pw);
    enter();
  } catch (err) { authError = err.message; draw(); }
});
document.addEventListener("input", e => { if (e.target.id === "search") { search = e.target.value; $("results").innerHTML = results(); } });
document.addEventListener("change", e => {
  if (e.target.id === "veg") { vegOnly = e.target.checked; draw(); }
  if (e.target.id === "backup") store.saveMember(gid, store.uid, { backup: e.target.value });
});
addEventListener("hashchange", onRoute);
setInterval(() => { if (route()[0] === "order" && group?.stage === "open") draw(); }, 30000);
if (store.auth.user()) enter(); else onRoute();
})();
