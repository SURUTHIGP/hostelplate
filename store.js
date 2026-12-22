// Shared data. Uses Firebase when configured, otherwise this browser (tabs share data).
window.makeStore = async function () {
  const cfg = window.CONFIG.firebase;
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(36).padStart(2, "0")).join("").slice(0, 20);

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
