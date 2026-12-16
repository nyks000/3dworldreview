import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  writeBatch,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCkigvEl7ltu0wY5plVyxqIdgZzGHcoi7s',
  authDomain: 'ehliyet-3dworldreview.firebaseapp.com',
  projectId: 'ehliyet-3dworldreview',
  storageBucket: 'ehliyet-3dworldreview.firebasestorage.app',
  messagingSenderId: '528945840251',
  appId: '1:528945840251:web:e7037c05758c3097a2a2de'
};

export const ADMIN_UID = 'dld6pFtATJd0XL3SSz7d70hvUG82';
const ADMIN_EMAIL = 'hoca@3dworldreview.app';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const pinsCol = collection(db, 'pins');

export function subscribePins(onData, onError) {
  const q = query(pinsCol, orderBy('dist', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const rawRouteId = d.routeId;
        list.push({
          id: docSnap.id,
          type: d.type || 'note',
          title: d.title || '',
          note: d.note || '',
          lat: Number(d.lat),
          lon: Number(d.lon),
          dist: Number(d.dist) || 0,
          routeId: rawRouteId === 'route1' || rawRouteId === 'route2' || rawRouteId === 'all' ? rawRouteId : 'all',
          hasExplicitRouteId: Boolean(rawRouteId),
          showOnMap: typeof d.showOnMap === 'boolean' ? d.showOnMap : true
        });
      });
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function savePin(pin) {
  const docRef = pin.id ? doc(pinsCol, pin.id) : doc(pinsCol);
  const routeId = pin.routeId === 'route1' || pin.routeId === 'route2' || pin.routeId === 'all' ? pin.routeId : 'all';
  const payload = {
    type: String(pin.type || 'note'),
    title: String(pin.title).trim().slice(0, 100),
    note: String(pin.note || '').trim().slice(0, 500),
    lat: Number(pin.lat),
    lon: Number(pin.lon),
    dist: Number(pin.dist) || 0,
    routeId,
    showOnMap: pin.showOnMap !== false,
    updatedAt: serverTimestamp()
  };
  await setDoc(docRef, payload);
  return docRef.id;
}

export async function deletePin(pinId) {
  await deleteDoc(doc(pinsCol, pinId));
}

export async function importPinsBatch(pins) {
  const batch = writeBatch(db);
  for (const p of pins) {
    if (!p || !p.title || typeof p.lat !== 'number' || typeof p.lon !== 'number') continue;
    const docRef = p.id ? doc(pinsCol, String(p.id)) : doc(pinsCol);
    const routeId = p.routeId === 'route1' || p.routeId === 'route2' || p.routeId === 'all' ? p.routeId : 'all';
    batch.set(docRef, {
      type: String(p.type || 'note'),
      title: String(p.title).trim().slice(0, 100),
      note: String(p.note || '').trim().slice(0, 500),
      lat: Number(p.lat),
      lon: Number(p.lon),
      dist: Number(p.dist) || 0,
      routeId,
      showOnMap: p.showOnMap !== false,
      updatedAt: serverTimestamp()
    });
  }
  await batch.commit();
}

export async function signInAdmin(password) {
  const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
  if (cred.user.uid !== ADMIN_UID) {
    await signOut(auth);
    throw new Error('Unauthorized account');
  }
  return cred.user;
}

export async function signOutAdmin() {
  await signOut(auth);
}

export function onAdminAuthState(callback) {
  return onAuthStateChanged(auth, (user) => {
    callback(user && user.uid === ADMIN_UID ? user : null);
  });
}
