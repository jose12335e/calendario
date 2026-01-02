// js/firebase.js (Firebase v10 + CDN)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-analytics.js";

const firebaseConfig = {
  apiKey: "AIzaSyDTsbWLf8nyeIivaQQ4GYkuQ2CypCIXY1k",
  authDomain: "calendario-55bfb.firebaseapp.com",
  projectId: "calendario-55bfb",
  storageBucket: "calendario-55bfb.firebasestorage.app",
  messagingSenderId: "186387853646",
  appId: "1:186387853646:web:a4380cabe4f3067e4aae1f",
  measurementId: "G-MZ98L8Y3Y9"
};

// Init
export const app = initializeApp(firebaseConfig);

// Servicios
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Analytics (solo si corre en https o localhost)
export const analytics = (() => {
  try { return getAnalytics(app); } catch { return null; }
})();
