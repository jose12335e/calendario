// js/login.page.js
import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

const toastRoot = document.getElementById("toastRoot");
function toast(title, desc = "") {
  if (!toastRoot) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<div class="t">${esc(title)}</div><div class="d">${esc(desc)}</div>`;
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
function esc(s="") {
  return String(s).replace(/[&<>"']/g, m => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[m]));
}

// Si ya está logueado, pa' dentro
onAuthStateChanged(auth, (user) => {
  if (user) window.location.replace("./app.html");
});

document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.replace("./app.html");
  } catch (err) {
    toast("Error", err.message || "No se pudo iniciar sesión.");
  }
});
