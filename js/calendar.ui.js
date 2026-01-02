import { addDays, fmtTime, monthGridRange, sameDay, startOfDay, fmtDateTime } from "./utils.js";

export function createCalendarUI({ daysRootId = "calendarDays" }) {
  const daysRoot = document.getElementById(daysRootId);

  let view = "month"; // month | week | day
  let currentDate = new Date();
  let events = [];
  let onSelectDay = null;
  let onOpenEvent = null;

  function setView(v){ view = v; render(); }
  function setDate(d){ currentDate = new Date(d); render(); }
  function setEvents(list){ events = Array.isArray(list) ? list : []; render(); }

  function render() {
    if (!daysRoot) return;
    if (view === "month") renderMonth();
    if (view === "week") renderWeek();
    if (view === "day") renderDay();
  }

  function renderMonth() {
    const { gridStart } = monthGridRange(currentDate);
    daysRoot.innerHTML = "";

    for (let i=0; i<42; i++) {
      const dayDate = addDays(gridStart, i);
      const dayEl = document.createElement("div");
      dayEl.className = "day";

      const isMuted = dayDate.getMonth() !== currentDate.getMonth();
      if (isMuted) dayEl.classList.add("is-muted");
      if (sameDay(dayDate, new Date())) dayEl.classList.add("is-today");

      dayEl.innerHTML = `<div class="n">${dayDate.getDate()}</div>`;

      // eventos del día (máximo 2 burbujas)
      const dayEvents = events.filter(ev => sameDay(ev.startAt?.toDate?.() ?? ev.startAt, dayDate));
      dayEvents.slice(0,2).forEach(ev => {
        dayEl.innerHTML += bubble(ev);
      });
      if (dayEvents.length > 2) {
        dayEl.innerHTML += `<div class="bubble"><div class="t">+${dayEvents.length-2} más</div><div class="m"></div></div>`;
      }

      dayEl.addEventListener("click", () => onSelectDay?.(dayDate));
      dayEl.addEventListener("dblclick", () => onSelectDay?.(dayDate, { openCreate: true }));
      daysRoot.appendChild(dayEl);
    }
  }

  function renderWeek() {
    const base = startOfDay(currentDate);
    const start = addDays(base, -base.getDay());
    const end = addDays(start, 7);

    const list = events
      .filter(ev => {
        const d = ev.startAt?.toDate?.() ?? ev.startAt;
        return d >= start && d < end;
      })
      .sort((a,b) => (a.startAt?.toDate?.() ?? a.startAt) - (b.startAt?.toDate?.() ?? b.startAt));

    daysRoot.innerHTML = `<div class="week-list"></div>`;
    const root = daysRoot.querySelector(".week-list");

    for (let i=0; i<7; i++){
      const d = addDays(start, i);
      const dayTitle = document.createElement("div");
      dayTitle.className = "week-day-title";
      dayTitle.innerHTML = `<strong>${d.toLocaleDateString("es-DO",{weekday:"long"})}</strong>
        <span class="muted small">${d.getDate()}/${d.getMonth()+1}</span>`;
      root.appendChild(dayTitle);

      const dayEvents = list.filter(ev => sameDay(ev.startAt?.toDate?.() ?? ev.startAt, d));

      if (dayEvents.length === 0){
        const empty = document.createElement("div");
        empty.className = "week-empty muted small";
        empty.textContent = "Sin eventos";
        root.appendChild(empty);
      } else {
        dayEvents.forEach(ev => {
          const item = document.createElement("div");
          item.className = "week-item";
          item.innerHTML = `
            <div class="dot" style="background:${ev.color || "#6ea8fe"}"></div>
            <div class="wmeta">
              <div class="wtitle">${escapeHtml(ev.title)}</div>
              <div class="muted small">${ev.allDay ? "Todo el día" : fmtTime(ev.startAt?.toDate?.() ?? ev.startAt)} · ${escapeHtml(ev.location||"")}</div>
            </div>
          `;
          item.addEventListener("click", () => onOpenEvent?.(ev));
          root.appendChild(item);
        });
      }
    }
  }

  function renderDay() {
    const base = startOfDay(currentDate);
    const end = addDays(base, 1);

    const list = events
      .filter(ev => {
        const d = ev.startAt?.toDate?.() ?? ev.startAt;
        return d >= base && d < end;
      })
      .sort((a,b) => (a.startAt?.toDate?.() ?? a.startAt) - (b.startAt?.toDate?.() ?? b.startAt));

    daysRoot.innerHTML = `<div class="day-view">
      <div class="day-head">
        <h3 style="margin:0;">${base.toLocaleDateString("es-DO",{weekday:"long"})}</h3>
        <div class="muted small">${base.getDate()}/${base.getMonth()+1}/${base.getFullYear()}</div>
      </div>
      <div class="day-list"></div>
    </div>`;

    const root = daysRoot.querySelector(".day-list");

    if (list.length === 0) {
      root.innerHTML = `<div class="muted small">Sin eventos</div>`;
      return;
    }

    list.forEach(ev => {
      const d = ev.startAt?.toDate?.() ?? ev.startAt;
      const item = document.createElement("div");
      item.className = "day-item";
      item.innerHTML = `
        <div class="dot" style="background:${ev.color || "#6ea8fe"}"></div>
        <div class="wmeta">
          <div class="wtitle">${escapeHtml(ev.title)}</div>
          <div class="muted small">${ev.allDay ? "Todo el día" : fmtDateTime(d)} · ${escapeHtml(ev.location||"")}</div>
          ${ev.description ? `<div class="muted small">${escapeHtml(ev.description)}</div>` : ""}
        </div>
      `;
      item.addEventListener("click", () => onOpenEvent?.(ev));
      root.appendChild(item);
    });
  }

  function bubble(ev){
    const d = ev.startAt?.toDate?.() ?? ev.startAt;
    const time = ev.allDay ? "Todo el día" : fmtTime(d);
    const color = ev.color || "#6ea8fe";
    return `
      <div class="bubble" style="border-color:${color}55;background:${color}22">
        <div class="t">${escapeHtml(ev.title)}</div>
        <div class="m">${escapeHtml(time)}</div>
      </div>
    `;
  }

  function escapeHtml(s="") {
    return String(s).replace(/[&<>"']/g, m => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[m]));
  }

  // API pública
  return {
    getState: () => ({ view, currentDate }),
    setView, setDate, setEvents,
    onSelectDay: (fn) => (onSelectDay = fn),
    onOpenEvent: (fn) => (onOpenEvent = fn),
  };
}
