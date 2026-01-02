// js/main.app.js
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  doc, getDoc, setDoc, updateDoc,
  collection, addDoc, deleteDoc, serverTimestamp,
  query, where, orderBy, onSnapshot, getDocs, runTransaction,
  arrayUnion, // ✅ NUEVO
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/* ---------------------------
  Helpers UI: toast + modals + tabs
---------------------------- */
const toastRoot = document.getElementById("toastRoot");

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function toast(title, desc = "") {
  if (!toastRoot) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<div class="t">${esc(title)}</div><div class="d">${esc(desc)}</div>`;
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function openModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.add("is-open");
  m.setAttribute("aria-hidden", "false");
}
function closeModal(idOrEl) {
  const m = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
  if (!m) return;
  m.classList.remove("is-open");
  m.setAttribute("aria-hidden", "true");
}
function initModalSystem() {
  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open]");
    if (opener) openModal(opener.getAttribute("data-open"));

    const closer = e.target.closest("[data-close]");
    if (closer) closeModal(closer.closest(".modal"));

    if (e.target.classList?.contains("backdrop")) {
      closeModal(e.target.closest(".modal"));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal.is-open").forEach(m => closeModal(m));
    }
  });
}
function initTabs() {
  document.querySelectorAll(".tabs").forEach(tabs => {
    const btns = tabs.querySelectorAll(".tab");
    const modal = tabs.closest(".modal");
    btns.forEach(btn => {
      btn.addEventListener("click", () => {
        btns.forEach(b => b.classList.remove("is-active"));
        modal.querySelectorAll(".pane").forEach(p => p.classList.remove("is-active"));
        btn.classList.add("is-active");
        const key = btn.getAttribute("data-tab");
        modal.querySelector(`.pane[data-pane="${key}"]`)?.classList.add("is-active");
      });
    });
  });
}

/* ---------------------------
  Helpers Firestore (anti crash)
---------------------------- */
function humanFirebaseError(err) {
  const code = err?.code || "";
  if (code === "permission-denied") return "Permisos insuficientes (revisa Rules).";
  if (code === "unavailable") return "Firestore no disponible (red/VPN/AdBlock).";
  if (code === "failed-precondition") return "Falta índice o precondición (revisa consola).";
  return err?.message || "Error de Firebase.";
}

async function safeGetDoc(ref) {
  try {
    return await getDoc(ref);
  } catch (err) {
    console.error(err);
    toast("Firebase", humanFirebaseError(err));
    throw err;
  }
}

async function safeGetDocs(q) {
  try {
    return await getDocs(q);
  } catch (err) {
    console.error(err);
    toast("Firebase", humanFirebaseError(err));
    throw err;
  }
}

/* ---------------------------
  Helpers fechas
---------------------------- */
const startOfDay = (d) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a, b) => {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear()===y.getFullYear() && x.getMonth()===y.getMonth() && x.getDate()===y.getDate();
};
const pad2 = (n) => String(n).padStart(2, "0");
const toLocalInputValue = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const fmtDateTime = (d) => {
  const x = new Date(d);
  return `${pad2(x.getDate())}/${pad2(x.getMonth()+1)}/${x.getFullYear()} ${pad2(x.getHours())}:${pad2(x.getMinutes())}`;
};
const fmtTime = (d) => `${pad2(new Date(d).getHours())}:${pad2(new Date(d).getMinutes())}`;

function monthGridRange(currentDate) {
  const first = new Date(currentDate);
  first.setDate(1);
  first.setHours(0,0,0,0);
  const dayOfWeek = first.getDay();
  const gridStart = addDays(first, -dayOfWeek);
  const gridEnd = addDays(gridStart, 42);
  return { gridStart, gridEnd };
}

/* ---------------------------
  Estado global
---------------------------- */
initModalSystem();
initTabs();

const state = {
  user: null,
  userDoc: null,
  coupleId: null,
  couple: null,
  view: "month",
  currentDate: new Date(),
  unsubEvents: null,
  events: [],
  uiBound: false,
  filter: {
    showMine: true,
    showPartner: true,
    range: 30,
  }
};

/* ---------------------------
  DOM
---------------------------- */
const btnLogout = document.getElementById("btnLogout");
const btnToday = document.getElementById("btnToday");
const calendarDays = document.getElementById("calendarDays");
const upcomingList = document.getElementById("upcomingList");

const eventForm = document.getElementById("eventForm");
const evTitle = document.getElementById("evTitle");
const evColor = document.getElementById("evColor");
const evStart = document.getElementById("evStart");
const evEnd = document.getElementById("evEnd");
const evLocation = document.getElementById("evLocation");
const evDesc = document.getElementById("evDesc");
const evAllDay = document.getElementById("evAllDay");
const evVisibility = document.getElementById("evVisibility");
const eventModalTitle = document.getElementById("eventModalTitle");

const joinCodeText = document.getElementById("joinCodeText");
const btnCopyCode = document.getElementById("btnCopyCode");
const joinCodeInput = document.getElementById("joinCodeInput");
const btnJoinCode = document.getElementById("btnJoinCode");

const chkPartner = document.getElementById("chkPartner");
const chkMine = document.getElementById("chkMine");
const rangeSelect = document.getElementById("rangeSelect");
const btnApplyFilters = document.getElementById("btnApplyFilters");

/* ---------------------------
  Online/offline feedback
---------------------------- */
window.addEventListener("offline", () => toast("Offline", "Sin internet (o Firestore bloqueado)."));
window.addEventListener("online", () => toast("Online", "Conexión restaurada."));

/* ---------------------------
  Auth guard
---------------------------- */
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("./login.html");
    return;
  }

  state.user = user;

  try {
    await ensureUserDoc(user.uid, {
      displayName: user.displayName || "",
      email: user.email || ""
    });

    await loadUserContext();

    if (!state.uiBound) {
      bindUI();
      state.uiBound = true;
    }

    refreshEventsListener();
    renderAll();
  } catch (err) {
    // toast ya mostrado
  }
});

/* ---------------------------
  Bind UI
---------------------------- */
function bindUI() {
  btnLogout?.addEventListener("click", async () => {
    await signOut(auth);
    window.location.replace("./login.html");
  });

  btnToday?.addEventListener("click", () => {
    state.currentDate = new Date();
    refreshEventsListener();
    renderAll();
    toast("Listo", "Volviste a hoy.");
  });

  document.querySelectorAll(".seg").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg").forEach(b => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      state.view = btn.dataset.view;
      refreshEventsListener();
      renderAll();
    });
  });

  btnApplyFilters?.addEventListener("click", () => {
    state.filter.showPartner = !!chkPartner?.checked;
    state.filter.showMine = !!chkMine?.checked;

    const v = rangeSelect?.value || "30";
    state.filter.range = (v === "7") ? 7 : (v === "30") ? 30 : 3650;

    renderAll();
    toast("Filtros", "Aplicados.");
  });

  btnCopyCode?.addEventListener("click", async () => {
    const code = (joinCodeText?.textContent || "").trim();
    if (!code || code === "----") return toast("Ojo", "No hay código todavía.");
    await navigator.clipboard.writeText(code);
    toast("Copiado", "Código copiado.");
  });

  btnJoinCode?.addEventListener("click", async () => {
    const code = (joinCodeInput?.value || "").trim().toUpperCase();
    if (!code) return toast("Ojo", "Escribe el código.");
    try {
      await joinCoupleByCode({ uid: state.user.uid, code });
      await loadUserContext();
      refreshEventsListener();
      renderAll();
      toast("Listo", "Vínculo completado.");
      closeModal("coupleModal");
    } catch (err) {
      toast("Error", humanFirebaseError(err));
    }
  });

  // crear vínculo automático al abrir modal
  document.addEventListener("click", async (e) => {
    const openCouple = e.target.closest('[data-open="coupleModal"]');
    if (!openCouple) return;

    setTimeout(async () => {
      try {
        if (!state.coupleId) {
          const { joinCode } = await createCouple({ uid: state.user.uid });
          joinCodeText && (joinCodeText.textContent = joinCode);
          await loadUserContext();
          toast("Vínculo creado", "Comparte el código con tu pareja.");
        } else {
          // si ya está vinculado, mostrar el código desde join_codes si existe
          const couple = await getCouple({ coupleId: state.coupleId });
          if (joinCodeText && couple?.joinCode) joinCodeText.textContent = couple.joinCode;
        }
      } catch (err) {
        toast("Error", humanFirebaseError(err));
      }
    }, 60);
  });

  eventForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.coupleId) return toast("Falta vincular", "Primero vincula tu pareja.");

    try {
      const payload = readEventForm();
      const eventId = eventForm.dataset.eventId;

      if (eventId) {
        await updateEvent({ coupleId: state.coupleId, eventId, payload });
        toast("Actualizado", "Evento actualizado.");
      } else {
        await createEvent({ coupleId: state.coupleId, uid: state.user.uid, payload });
        toast("Guardado", "Evento creado.");
      }

      resetEventForm();
      closeModal("eventModal");
    } catch (err) {
      toast("Error", humanFirebaseError(err));
    }
  });
}

/* ---------------------------
  Contexto user/couple
---------------------------- */
async function ensureUserDoc(uid, base) {
  const ref = doc(db, "users", uid);
  const snap = await safeGetDoc(ref);
  if (snap.exists()) return;

  await setDoc(ref, {
    displayName: base.displayName || "",
    email: base.email || "",
    coupleId: null,
    createdAt: serverTimestamp(),
  });
}

async function loadUserContext() {
  const userRef = doc(db, "users", state.user.uid);
  const userSnap = await safeGetDoc(userRef);

  state.userDoc = userSnap.exists() ? userSnap.data() : null;
  state.coupleId = state.userDoc?.coupleId || null;

  state.couple = state.coupleId ? await getCouple({ coupleId: state.coupleId }) : null;
  if (joinCodeText) joinCodeText.textContent = state.couple?.joinCode || "----";
}

/* ---------------------------
  Pareja (vínculo) — ✅ FIX REAL: join_codes
---------------------------- */
function genJoinCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const B = "23456789";
  const p1 = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join("");
  const p2 = Array.from({ length: 4 }, () => B[Math.floor(Math.random() * B.length)]).join("");
  return `${p1}-${p2}`;
}

async function createCouple({ uid }) {
  const coupleId = crypto.randomUUID();
  const joinCode = genJoinCode();

  // 1) crear pareja
  await setDoc(doc(db, "couples", coupleId), {
    members: [uid],
    joinCode,
    createdAt: serverTimestamp(),
  });

  // 2) crear mapa público para lookup: join_codes/{CODE} => coupleId
  await setDoc(doc(db, "join_codes", joinCode), {
    coupleId,
    ownerUid: uid,
    createdAt: serverTimestamp(),
  });

  // 3) set coupleId en users
  await updateDoc(doc(db, "users", uid), { coupleId });

  return { coupleId, joinCode };
}

async function joinCoupleByCode({ uid, code }) {
  // ✅ lookup directo por docId
  const codeRef = doc(db, "join_codes", code);
  const codeSnap = await safeGetDoc(codeRef);
  if (!codeSnap.exists()) throw new Error("Código inválido.");

  const { coupleId } = codeSnap.data() || {};
  if (!coupleId) throw new Error("Código dañado.");

  const coupleRef = doc(db, "couples", coupleId);

  // ✅ Unirse sin listar couples
  await updateDoc(coupleRef, { members: arrayUnion(uid) });

  // set coupleId a este usuario
  await updateDoc(doc(db, "users", uid), { coupleId });

  return { coupleId };
}

async function getCouple({ coupleId }) {
  const ref = doc(db, "couples", coupleId);
  const snap = await safeGetDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/* ---------------------------
  Eventos (CRUD + listener)
---------------------------- */
async function createEvent({ coupleId, uid, payload }) {
  const col = collection(db, "couples", coupleId, "events");
  await addDoc(col, {
    ...payload,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

async function updateEvent({ coupleId, eventId, payload }) {
  const ref = doc(db, "couples", coupleId, "events", eventId);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

async function removeEvent({ coupleId, eventId }) {
  const ref = doc(db, "couples", coupleId, "events", eventId);
  await deleteDoc(ref);
}

function refreshEventsListener() {
  if (state.unsubEvents) { state.unsubEvents(); state.unsubEvents = null; }

  if (!state.coupleId) {
    state.events = [];
    renderAll();
    return;
  }

  const { rangeStart, rangeEnd } = computeRange();
  const col = collection(db, "couples", state.coupleId, "events");

  const q = query(
    col,
    where("startAt", ">=", rangeStart),
    where("startAt", "<", rangeEnd),
    orderBy("startAt", "asc")
  );

  state.unsubEvents = onSnapshot(q, (snap) => {
    state.events = snap.docs.map(d => {
      const ev = d.data();
      return {
        id: d.id,
        ...ev,
        startAt: ev.startAt?.toDate ? ev.startAt.toDate() : ev.startAt,
        endAt: ev.endAt?.toDate ? ev.endAt.toDate() : ev.endAt,
      };
    });
    renderAll();
  }, (err) => {
    console.error(err);
    toast("Error", humanFirebaseError(err));
  });
}

function computeRange() {
  if (state.view === "month") {
    const { gridStart, gridEnd } = monthGridRange(state.currentDate);
    return { rangeStart: gridStart, rangeEnd: gridEnd };
  }
  if (state.view === "week") {
    const base = startOfDay(state.currentDate);
    const start = addDays(base, -base.getDay());
    const end = addDays(start, 7);
    return { rangeStart: start, rangeEnd: end };
  }
  const base = startOfDay(state.currentDate);
  return { rangeStart: base, rangeEnd: addDays(base, 1) };
}

/* ---------------------------
  Render (Mes + Próximos)
---------------------------- */
function filteredEvents() {
  return (state.events || []).filter(ev => {
    const mine = ev.createdBy === state.user.uid;
    const partner = !mine;

    if (ev.visibility === "private" && !mine) return false;
    if (!state.filter.showMine && mine) return false;
    if (!state.filter.showPartner && partner) return false;

    return true;
  });
}

function renderAll() {
  renderCalendarMonth();
  renderUpcoming();
}

function renderCalendarMonth() {
  if (!calendarDays) return;

  const events = filteredEvents();
  const { gridStart } = monthGridRange(state.currentDate);
  calendarDays.innerHTML = "";

  for (let i = 0; i < 42; i++) {
    const dayDate = addDays(gridStart, i);
    const cell = document.createElement("div");
    cell.className = "day";

    if (dayDate.getMonth() !== state.currentDate.getMonth()) cell.classList.add("is-muted");
    if (sameDay(dayDate, new Date())) cell.classList.add("is-today");

    cell.innerHTML = `<div class="n">${dayDate.getDate()}</div>`;

    const dayEvents = events.filter(ev => sameDay(ev.startAt, dayDate));
    dayEvents.slice(0, 2).forEach(ev => { cell.innerHTML += bubble(ev); });
    if (dayEvents.length > 2) {
      cell.innerHTML += `<div class="bubble"><div class="t">+${dayEvents.length - 2} más</div><div class="m"></div></div>`;
    }

    cell.addEventListener("dblclick", () => {
      prefillNewEvent(dayDate);
      openModal("eventModal");
    });

    calendarDays.appendChild(cell);
  }

  function bubble(ev) {
    const time = ev.allDay ? "Todo el día" : fmtTime(ev.startAt);
    const c = ev.color || "#6ea8fe";
    return `
      <div class="bubble" style="border-color:${c}55;background:${c}22">
        <div class="t">${esc(ev.title || "Sin título")}</div>
        <div class="m">${esc(time)}</div>
      </div>
    `;
  }
}

function renderUpcoming() {
  if (!upcomingList) return;

  const now = new Date();
  const end = addDays(now, state.filter.range || 30);

  const events = filteredEvents()
    .filter(ev => ev.startAt >= now && ev.startAt <= end)
    .sort((a,b) => a.startAt - b.startAt)
    .slice(0, 10);

  if (events.length === 0) {
    upcomingList.innerHTML = `<div class="item"><div class="meta muted">No hay eventos próximos.</div></div>`;
    return;
  }

  upcomingList.innerHTML = events.map(ev => `
    <div class="item" data-id="${ev.id}">
      <div class="top">
        <div class="title">${esc(ev.title || "Sin título")}</div>
        <div class="muted small">${ev.allDay ? "Todo el día" : ""}</div>
      </div>
      <div class="meta">${esc(fmtDateTime(ev.startAt))}${ev.location ? " · " + esc(ev.location) : ""}</div>
      <div class="meta muted small">${ev.visibility === "private" ? "Privado" : "Pareja"} · ${ev.createdBy === state.user.uid ? "Tú" : "Tu pareja"}</div>
      <div class="row gap" style="margin-top:10px;">
        <button class="btn small" data-act="edit">Editar</button>
        <button class="btn small" data-act="del" style="border-color: rgba(255,107,107,.35)">Borrar</button>
      </div>
    </div>
  `).join("");

  upcomingList.querySelectorAll(".item").forEach(card => {
    const id = card.getAttribute("data-id");
    const ev = (state.events || []).find(x => x.id === id);
    if (!ev) return;

    card.querySelector('[data-act="edit"]')?.addEventListener("click", () => {
      prefillEditEvent(ev);
      openModal("eventModal");
    });

    card.querySelector('[data-act="del"]')?.addEventListener("click", async () => {
      if (!confirm("¿Seguro que quieres borrar este evento?")) return;
      try {
        await removeEvent({ coupleId: state.coupleId, eventId: ev.id });
        toast("Borrado", "Evento eliminado.");
      } catch (err) {
        toast("Error", humanFirebaseError(err));
      }
    });
  });
}

/* ---------------------------
  Form evento
---------------------------- */
function readEventForm() {
  const title = (evTitle?.value || "").trim();
  const color = evColor?.value || "#6ea8fe";
  const startAt = evStart?.value ? new Date(evStart.value) : new Date();
  const endAt = evEnd?.value ? new Date(evEnd.value) : new Date(startAt);
  const location = (evLocation?.value || "").trim();
  const description = (evDesc?.value || "").trim();
  const allDay = !!evAllDay?.checked;
  const visibility = evVisibility?.value || "couple";

  if (!title) throw new Error("Pon un título.");
  if (endAt < startAt) throw new Error("El fin no puede ser antes del inicio.");

  return { title, color, startAt, endAt, location, description, allDay, visibility };
}

function resetEventForm() {
  eventForm?.reset();
  delete eventForm?.dataset?.eventId;
  if (eventModalTitle) eventModalTitle.textContent = "Nuevo evento";
}

function prefillNewEvent(dayDate) {
  resetEventForm();
  const d = new Date(dayDate);
  d.setHours(9,0,0,0);
  const end = new Date(d);
  end.setHours(10,0,0,0);
  evStart && (evStart.value = toLocalInputValue(d));
  evEnd && (evEnd.value = toLocalInputValue(end));
  evColor && (evColor.value = "#6ea8fe");
  evVisibility && (evVisibility.value = "couple");
}

function prefillEditEvent(ev) {
  resetEventForm();
  eventForm.dataset.eventId = ev.id;
  if (eventModalTitle) eventModalTitle.textContent = "Editar evento";

  evTitle && (evTitle.value = ev.title || "");
  evColor && (evColor.value = ev.color || "#6ea8fe");
  evStart && (evStart.value = toLocalInputValue(ev.startAt));
  evEnd && (evEnd.value = toLocalInputValue(ev.endAt || ev.startAt));
  evLocation && (evLocation.value = ev.location || "");
  evDesc && (evDesc.value = ev.description || "");
  evAllDay && (evAllDay.checked = !!ev.allDay);
  evVisibility && (evVisibility.value = ev.visibility || "couple");
}
