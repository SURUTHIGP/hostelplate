// Shared data. Uses Firebase when configured, otherwise this browser (tabs share data).
window.makeStore = async function () {
  const cfg = window.CONFIG.firebase;
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(36).padStart(2, "0")).join("").slice(0, 20);

  // Server mode: opened from server.js, so every phone shares the same groups.
  let server = null;
  if (!cfg && location.protocol.startsWith("http")) {
    try { const r = await fetch("/api/ping"); const j = await r.json(); if (j.ok) server = j; } catch {}
  }
  if (server) {
    let session = JSON.parse(sessionStorage.getItem("srv") || "null");
    const call = async (method, url, body) => {
      const r = await fetch("/api/" + url, { method, headers: session ? { Authorization: "Bearer " + session.token } : {}, body: body && JSON.stringify(body) });
      const j = await r.json();
      if (r.status === 401) { sessionStorage.removeItem("srv"); location.reload(); }
      if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status });
      return j;
    };
    const enter = async (path, body) => { session = await call("POST", path, body); sessionStorage.setItem("srv", JSON.stringify(session)); };
    const refresh = new Set(), now = () => refresh.forEach(f => f());
    const change = async (method, url, body) => { await call(method, url, body); now(); };
    const local = ["localhost", "127.0.0.1"].includes(location.hostname);
    return {
      local: false, server: true, base: local && server.address ? server.address : null,
      get uid() { return session?.user.uid; },
      auth: {
        user: () => session?.user,
        signup: (name, email, password) => enter("signup", { name, email, password }),
        login: (email, password) => enter("login", { email, password }),
        async logout() { session = null; sessionStorage.removeItem("srv"); }
      },
      async create(group) { return (await call("POST", "group", group)).id; },
      watch(id, cb) {
        let last = "", stopped = false;
        const f = async () => {
          try { const d = await call("GET", "group/" + id); const t = JSON.stringify(d); if (!stopped && t !== last) { last = t; cb(d.group, d.members); } }
          catch (e) { if (!stopped && e.status === 404) cb(null, {}, e); }
        };
        const timer = setInterval(f, 2000);
        refresh.add(f); f();
        return () => { stopped = true; clearInterval(timer); refresh.delete(f); };
      },
      saveMember: (id, who, patch) => change("PUT", `group/${id}/member/${who}`, patch),
      saveGroup: (id, patch) => change("PATCH", "group/" + id, patch)
    };
  }

  if (!cfg) {
    // Test accounts kept in this browser only. Each tab can be logged in as a different person.
    let session = JSON.parse(sessionStorage.getItem("session") || "null");
    const hash = async t => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), x => x.toString(16).padStart(2, "0")).join("");
    const start = a => { session = { uid: a.uid, name: a.name, email: a.email }; sessionStorage.setItem("session", JSON.stringify(session)); };
    const auth = {
      user: () => session,
      async signup(name, email, pw) {
        if (localStorage.getItem("acc:" + email)) throw new Error("That email already has an account. Log in instead.");
        const salt = rid(), a = { uid: rid(), name, email, salt, hash: await hash(salt + pw) };
        localStorage.setItem("acc:" + email, JSON.stringify(a)); start(a);
      },
      async login(email, pw) {
        const a = JSON.parse(localStorage.getItem("acc:" + email) || "null");
        if (!a || a.hash !== (await hash(a.salt + pw))) throw new Error("Wrong email or password.");
        start(a);
      },
      async logout() { session = null; sessionStorage.removeItem("session"); }
    };
    const read = id => JSON.parse(localStorage.getItem("g:" + id) || "null");
    const watchers = new Set();
    const emit = () => watchers.forEach(f => f());
    const write = (id, v) => { localStorage.setItem("g:" + id, JSON.stringify(v)); emit(); };
    addEventListener("storage", emit);
    return {
      local: true, auth, get uid() { return session?.uid; },
      async create(group) { const id = rid(); write(id, { group: { ...group, host: session.uid }, members: {} }); return id; },
      watch(id, cb) {
        const f = () => { const d = read(id); cb(d && d.group, d ? d.members : {}); };
        watchers.add(f); f();
        return () => watchers.delete(f);
      },
      async saveMember(id, who, patch) { const d = read(id); d.members[who] = { ...d.members[who], ...patch }; write(id, d); },
      async removeMember(id, who) { const d = read(id); delete d.members[who]; write(id, d); },
      async saveGroup(id, patch) { const d = read(id); Object.assign(d.group, patch); write(id, d); }
    };
  }

  const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + "app.js"), import(base + "auth.js"), import(base + "firestore.js")]);
  const app = initializeApp(cfg);
  const au = A.getAuth(app);
  await new Promise(done => { const off = A.onAuthStateChanged(au, () => { off(); done(); }); });
  const friendly = e => new Error({
    "auth/email-already-in-use": "That email already has an account. Log in instead.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/weak-password": "Use at least 6 characters.",
    "auth/invalid-email": "Check the email address."
  }[e.code] || "Could not sign in. Check your connection and try again.");
  const auth = {
    user: () => au.currentUser && { uid: au.currentUser.uid, name: au.currentUser.displayName || au.currentUser.email.split("@")[0], email: au.currentUser.email },
    async signup(name, email, pw) {
      try { const c = await A.createUserWithEmailAndPassword(au, email, pw); await A.updateProfile(c.user, { displayName: name }); }
      catch (e) { throw friendly(e); }
    },
    async login(email, pw) { try { await A.signInWithEmailAndPassword(au, email, pw); } catch (e) { throw friendly(e); } },
    logout: () => A.signOut(au)
  };
  const db = F.getFirestore(app);
  const g = id => F.doc(db, "groups", id);
  const m = (id, who) => F.doc(db, "groups", id, "members", who);
  return {
    local: false, auth, get uid() { return au.currentUser?.uid; },
    async create(group) { const id = rid(); await F.setDoc(g(id), { ...group, host: au.currentUser.uid }); return id; },
    watch(id, cb) {
      let group, members = {}, ready = false;
      const fail = e => cb(null, {}, e);
      const a = F.onSnapshot(g(id), s => { group = s.data() || null; ready = true; cb(group, members); }, fail);
      const b = F.onSnapshot(F.collection(db, "groups", id, "members"), s => {
        members = {}; s.forEach(d => (members[d.id] = d.data())); if (ready) cb(group, members); }, fail);
      return () => { a(); b(); };
    },
    saveMember: (id, who, patch) => F.setDoc(m(id, who), patch, { merge: true }),
    removeMember: (id, who) => F.deleteDoc(m(id, who)),
    saveGroup: (id, patch) => F.updateDoc(g(id), patch)
  };
};
