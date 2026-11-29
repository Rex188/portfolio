const root = document.documentElement;

export function initUIMode({
  name,
  values,
  defaultValue,
  storageKey = name,
  button = null,
  system = null     
}) {
  const get = () => root.dataset[name] || defaultValue;

  const set = (value) => {
    root.dataset[name] = value;
    localStorage.setItem(storageKey, value);
    if (button) {
      button.setAttribute(
        "aria-pressed",
        value === values[values.length - 1]
      );

      button.textContent =
      value === "dark" ? "light" : "dark";
  
    }
  };

  // --- init ---
  let initial = localStorage.getItem(storageKey);

  if (!values.includes(initial) && system === "prefers-color-scheme") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    initial = prefersDark ? values[1] : values[0];
  }

  set(values.includes(initial) ? initial : defaultValue);

  // --- toggle ---
  if (button && values.length === 2) {
    button.onclick = () => {
      const cur = get();
      const next = cur === values[0] ? values[1] : values[0];
      set(next);
    };
  }

  return { get, set };
}