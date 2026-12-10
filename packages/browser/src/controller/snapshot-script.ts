export const SNAPSHOT_SCRIPT = `(arg) => {
  const INTERACTIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],[role=menuitem],[role=switch],[role=combobox],[contenteditable=""],[contenteditable=true],[tabindex]:not([tabindex="-1"])';
  document.querySelectorAll("[" + arg.attribute + "]").forEach((el) => el.removeAttribute(arg.attribute));
  const clean = (text, max) => (text || "").replace(/\\s+/g, " ").trim().slice(0, max);
  const isVisible = (el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const roleOf = (el) => {
    const explicit = el.getAttribute("role");
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === "a") return "link";
    if (tag === "button" || tag === "summary") return "button";
    if (tag === "select") return "combobox";
    if (tag === "textarea") return "textbox";
    if (tag !== "input") return el.isContentEditable ? "textbox" : "generic";
    const type = (el.getAttribute("type") || "text").toLowerCase();
    if (type === "checkbox" || type === "radio") return type;
    if (["button", "submit", "reset", "image"].includes(type)) return "button";
    return type === "range" ? "slider" : "textbox";
  };
  const nameOf = (el) => {
    const aria = el.getAttribute("aria-label");
    if (aria) return clean(aria, arg.maxName);
    const by = el.getAttribute("aria-labelledby");
    if (by) {
      const text = by.split(/\\s+/).map((id) => (document.getElementById(id) || {}).textContent || "").join(" ");
      if (clean(text, arg.maxName)) return clean(text, arg.maxName);
    }
    if (el.labels && el.labels.length) return clean(Array.from(el.labels).map((label) => label.textContent).join(" "), arg.maxName);
    const type = (el.getAttribute("type") || "").toLowerCase();
    const buttonValue = el.tagName === "INPUT" && ["submit", "button", "reset"].includes(type) ? el.value : "";
    return clean(el.getAttribute("alt") || el.innerText || buttonValue || el.getAttribute("placeholder") || el.getAttribute("title") || el.getAttribute("name"), arg.maxName);
  };
  const valueOf = (el) => {
    if (!["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return undefined;
    if ((el.getAttribute("type") || "").toLowerCase() === "password") return undefined;
    if (/password/i.test(el.getAttribute("autocomplete") || "") || el.hasAttribute("data-sensitive")) return undefined;
    return clean(el.value, arg.maxValue);
  };
  const candidates = Array.from(document.querySelectorAll(INTERACTIVE)).filter(isVisible);
  const elements = candidates.slice(0, arg.maxElements).map((el, index) => {
    const ref = arg.generation + "." + (index + 1);
    el.setAttribute(arg.attribute, ref);
    const type = el.tagName === "INPUT" ? (el.getAttribute("type") || "text").toLowerCase() : undefined;
    const href = el.tagName === "A" ? el.getAttribute("href") || undefined : undefined;
    return {
      ref,
      role: roleOf(el),
      name: nameOf(el),
      tag: el.tagName.toLowerCase(),
      inputType: type,
      value: valueOf(el),
      isDisabled: Boolean(el.disabled) || el.getAttribute("aria-disabled") === "true",
      isChecked: typeof el.checked === "boolean" ? el.checked : undefined,
      href: href ? clean(href, arg.maxName) : undefined,
    };
  });
  const headings = Array.from(document.querySelectorAll("h1,h2,h3")).filter(isVisible).slice(0, arg.maxHeadings)
    .map((el) => el.tagName.toLowerCase() + " " + clean(el.textContent, arg.maxName));
  return { title: clean(document.title, arg.maxName), headings, elements, totalCandidates: candidates.length };
}`;

export function invokeScript(script: string, arg: unknown): string {
  return `(${script})(${JSON.stringify(arg)})`;
}
