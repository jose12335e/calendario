import { db } from "./firebase.js";
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  serverTimestamp,
  query, where, orderBy, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

export function eventsCol(coupleId) {
  return collection(db, "couples", coupleId, "events");
}

export async function createEvent({ coupleId, uid, payload }) {
  return addDoc(eventsCol(coupleId), {
    title: payload.title?.trim() || "Sin título",
    description: payload.description?.trim() || "",
    location: payload.location?.trim() || "",
    startAt: payload.startAt, // Date -> Firestore convierte en Timestamp
    endAt: payload.endAt,
    allDay: !!payload.allDay,
    visibility: payload.visibility || "couple",
    color: payload.color || "#6ea8fe",
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateEvent({ coupleId, eventId, payload }) {
  return updateDoc(doc(db, "couples", coupleId, "events", eventId), {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function removeEvent({ coupleId, eventId }) {
  return deleteDoc(doc(db, "couples", coupleId, "events", eventId));
}

/**
 * Listener por rango (filtra por startAt).
 * Nota: eventos que empiezan antes del rango y terminan dentro NO entran.
 * (Para versión 1 está perfecto; luego lo refinamos con keys).
 */
export function listenEventsRange({ coupleId, rangeStart, rangeEnd, onData }) {
  const q = query(
    eventsCol(coupleId),
    where("startAt", ">=", rangeStart),
    where("startAt", "<", rangeEnd),
    orderBy("startAt", "asc")
  );

  return onSnapshot(q, (snap) => {
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    onData(list);
  });
}
