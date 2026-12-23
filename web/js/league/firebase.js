// Everything that talks to Firebase. The rest of the site only uses the functions returned by connect().
import { merge } from "./standings.js";

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';

export async function connect(config) {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}${m}.js`)));
  const app = initializeApp(config), auth = A.getAuth(app), db = F.getFirestore(app);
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
    // One document per person per day. Finished games are added to it, and never changed.
    async submit(day, fresh) {
      const ref = F.doc(db, "scores", `${day}_${me()}`), next = merge((await F.getDoc(ref)).data(), fresh);
      if (next) await F.setDoc(ref, { ...next, day, uid: me() });
    },
    table: async day => (await F.getDocs(F.query(F.collection(db, 'scores'), F.where('day', '==', day), F.limit(1000)))).docs.map(d => d.data()),
    // every day this person has played
    history: async () => (await F.getDocs(F.query(F.collection(db, 'scores'), F.where('uid', '==', me())))).docs.map(d => d.data()),
    async remove() {
      const mine = await F.getDocs(F.query(F.collection(db, 'scores'), F.where('uid', '==', me())));
      await Promise.all(mine.docs.map(d => F.deleteDoc(d.ref)));
      await F.deleteDoc(profile(me()));
      await A.deleteUser(auth.currentUser);
    },
  };
}
