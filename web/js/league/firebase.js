// Everything that talks to Firebase. The rest of the site only uses the functions returned by connect().
import { merge } from "./standings.js";

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

export async function connect(config) {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}${m}.js`)));
  const app = initializeApp(config), auth = A.getAuth(app), db = F.getFirestore(app);
  const table = code => F.doc(db, 'tables', code), person = p => ({ name: p.name, club: p.club });
  const tables = async () => (await F.getDocs(F.query(F.collection(db, 'tables'), F.where('uids', 'array-contains', me())))).docs.map(d => ({ ...d.data(), code: d.id }));
  // the last person to leave takes the table with them
  const leave = async code => {
    const t = (await F.getDoc(table(code))).data(), id = me();
    if (!t?.uids.includes(id)) return;
    await (t.uids.length === 1 ? F.deleteDoc(table(code)) : F.updateDoc(table(code), { uids: F.arrayRemove(id), [`people.${id}`]: F.deleteField() }));
  };
  const profile = id => F.doc(db, 'profiles', id), me = () => auth.currentUser.uid;
  return {
    onUser: fn => A.onAuthStateChanged(auth, u => fn(u ? u.uid : null)),
    google: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    logIn: (email, password) => A.signInWithEmailAndPassword(auth, email, password),
    signUp: (email, password) => A.createUserWithEmailAndPassword(auth, email, password),
    reset: email => A.sendPasswordResetEmail(auth, email),
    logOut: () => A.signOut(auth),
    getProfile: async () => (await F.getDoc(profile(me()))).data() || null,
    setProfile: p => F.setDoc(profile(me()), p),
    // One document per person per day. Finished games are added to it, and never changed. Returns the day as it now stands.
    async submit(day, fresh) {
      const uid = me(), ref = F.doc(db, "scores", `${day}_${uid}`), saved = (await F.getDoc(ref)).data(), next = merge(saved, fresh);
      if (next) await F.setDoc(ref, { ...next, day, uid });
      return next ? { ...next, day, uid } : saved;
    },
    table: async day => (await F.getDocs(F.query(F.collection(db, 'scores'), F.where('day', '==', day), F.limit(1000)))).docs.map(d => d.data()),
    // every day this person has played
    history: async () => (await F.getDocs(F.query(F.collection(db, 'scores'), F.where('uid', '==', me())))).docs.map(d => d.data()),
    // The all-time table: one running total per person, {name, club, total, days}.
    totals: async () => (await F.getDocs(F.query(F.collection(db, 'totals'), F.orderBy('total', 'desc'), F.limit(1000)))).docs.map(d => ({ ...d.data(), uid: d.id })),
    setTotal: t => F.setDoc(F.doc(db, 'totals', me()), t),
    // Friends' tables: {name, uids: [everyone in it, oldest first], people: {uid: {name, club}}}, stored under its invite code.
    tables, leaveTable: leave,
    getTable: async code => { const t = (await F.getDoc(table(code))).data(); return t ? { ...t, code } : null; },
    createTable: (code, name, p) => F.setDoc(table(code), { name, uids: [me()], people: { [me()]: person(p) } }),
    joinTable: (code, p) => F.updateDoc(table(code), { uids: F.arrayUnion(me()), [`people.${me()}`]: person(p) }),
    // puts a new nickname or club on every table this person is in
    renameIn: async p => { await Promise.all((await tables()).map(t => F.updateDoc(table(t.code), { [`people.${me()}`]: person(p) }))); },
    async remove() {
      for (const t of await tables()) await leave(t.code);
      const mine = await F.getDocs(F.query(F.collection(db, 'scores'), F.where('uid', '==', me())));
      await Promise.all(mine.docs.map(d => F.deleteDoc(d.ref)));
      await F.deleteDoc(F.doc(db, 'totals', me()));
      await F.deleteDoc(profile(me()));
      await A.deleteUser(auth.currentUser);
    },
  };
}
