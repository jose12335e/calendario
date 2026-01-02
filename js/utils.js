export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0,0,0,0);
  return x;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfMonth(d) {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0,0,0,0);
  return x;
}

export function endOfMonth(d) {
  const x = new Date(d);
  x.setMonth(x.getMonth()+1, 1);
  x.setHours(0,0,0,0);
  return x;
}

export function pad2(n){ return String(n).padStart(2,"0"); }

export function fmtDateTime(d) {
  const x = new Date(d);
  return `${pad2(x.getDate())}/${pad2(x.getMonth()+1)}/${x.getFullYear()} ${pad2(x.getHours())}:${pad2(x.getMinutes())}`;
}

export function fmtTime(d) {
  const x = new Date(d);
  return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`;
}

export function sameDay(a,b){
  const x = new Date(a), y = new Date(b);
  return x.getFullYear()===y.getFullYear() && x.getMonth()===y.getMonth() && x.getDate()===y.getDate();
}

export function monthGridRange(currentDate) {
  // 6 semanas * 7 días (42 celdas)
  const first = startOfMonth(currentDate);
  const dayOfWeek = first.getDay(); // 0=Dom
  const gridStart = addDays(first, -dayOfWeek);
  const gridEnd = addDays(gridStart, 42);
  return { gridStart, gridEnd };
}
