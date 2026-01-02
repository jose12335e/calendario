export function initModals() {
  const openers = document.querySelectorAll("[data-open]");

  openers.forEach(btn => {
    btn.addEventListener("click", () => openModal(btn.getAttribute("data-open")));
  });

  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-close]");
    if (closeBtn) closeModal(closeBtn.closest(".modal"));

    // click fuera (backdrop)
    const backdrop = e.target.classList?.contains("backdrop") ? e.target : null;
    if (backdrop) closeModal(backdrop.closest(".modal"));
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal.is-open").forEach(m => closeModal(m));
    }
  });
}

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}

export function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}
