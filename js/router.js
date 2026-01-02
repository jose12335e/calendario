import { watchAuth } from "./auth.js";

export function protectPage({ mustBeAuth, onOk }) {
  watchAuth((user) => {
    if (mustBeAuth && !user) window.location.href = "/login.html";
    if (!mustBeAuth && user) window.location.href = "/app.html";
    if (onOk) onOk(user);
  });
}
