// Tiny helpers for building the interface.
export function el(tag, cls = "", parent = null, text = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  if (tag === "button") e.type = "button";
  parent?.append(e);
  return e;
}

// Only touches the page when something changed.
export function setText(e, text) {
  if (e._text !== text) e.textContent = e._text = text;
}

export function button(parent, text, onClick, cls = "") {
  const b = el("button", cls, parent, text);
  b.addEventListener("click", onClick);
  return b;
}
