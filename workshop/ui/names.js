// What a layer is called, in words a designer would use. A layer in a prototype is an HTML element,
// and its honest technical name is a selector (div.hm-card); that stays available as small print,
// but it is not what people read. The rules, in order:
//
// 1. What the page itself calls it: an aria-label, alt text, a title or a placeholder (for a box,
//    only when that is short enough to be a name).
// 2. A layer that is text is named by its text, as design tools name text layers.
// 3. A container is named after its id or class, read as words: prefixes and noise dropped, common
//    abbreviations spelled out (hm-card → Card, pageHome → Page home, poOv → Overlay).
// 4. Otherwise what kind of thing it is: Button, Image, List, Group.
//
// plainName is pure (facts in, name out), so it's tested in Node; nameOf reads the facts off an element.
const KIND = {
  nav: "Navigation", header: "Header", footer: "Footer", main: "Content", aside: "Sidebar", section: "Section", article: "Article", form: "Form",
  ul: "List", ol: "List", li: "List item", table: "Table", tr: "Row", td: "Cell", th: "Cell", img: "Image", picture: "Image", svg: "Icon", video: "Video",
  canvas: "Canvas", iframe: "Embed", dialog: "Dialog", hr: "Divider", button: "Button", a: "Link", textarea: "Text field", select: "Dropdown", input: "Field",
  h1: "Heading", h2: "Heading", h3: "Heading", h4: "Heading", h5: "Heading", h6: "Heading", p: "Text", span: "Text", label: "Label", b: "Text", strong: "Text",
  em: "Text", i: "Text", small: "Text", code: "Code", pre: "Code", body: "Page",
};
const ROLE = { button: "Button", link: "Link", navigation: "Navigation", dialog: "Dialog", tab: "Tab", tablist: "Tabs", list: "List", listitem: "List item", img: "Image", menu: "Menu", menuitem: "Menu item", checkbox: "Checkbox", switch: "Switch", search: "Search", toolbar: "Toolbar", banner: "Header", main: "Content", complementary: "Sidebar" };
const INPUT = { checkbox: "Checkbox", radio: "Radio button", range: "Slider", file: "File picker", submit: "Button", button: "Button", search: "Search field", color: "Colour picker", date: "Date field" };
const SPELL = { btn: "button", nav: "navigation", img: "image", pic: "image", hdr: "header", ftr: "footer", col: "column", cols: "columns", wrap: "wrapper", crumb: "breadcrumb", crumbs: "breadcrumb", seg: "segment", vw: "view", ov: "overlay", lbl: "label", ttl: "title", desc: "description", ico: "icon", bg: "background", sec: "section", msg: "message", cfg: "settings", nfo: "info", ctr: "container", cta: "call to action", tbl: "table", ctx: "context", dlg: "dialog", sb: "sidebar", tb: "toolbar" };
// classes that say how something looks or behaves, not what it is
const NOISE = /^(on|off|open|closed|active|selected|current|hidden|show|shown|visible|disabled|is|has|js|ws|flex|grid|row|rows|block|inline|abs|rel|fixed|sticky|clearfix|sm|md|lg|xl|xs|full|auto|left|right|center|top|bottom|dark|light|primary|secondary)$/;
const clip = (s, n = 28) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const tidy = (s) => String(s || "").replace(/\s+/g, " ").trim();

// "hm-card" → ["card"]; "pageHome" → ["page", "home"]; "poOv" → ["overlay"]; "x1y2z3" → []
function words(token) {
  const parts = String(token || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .map((w) => w.toLowerCase())
    .filter(Boolean);
  if (parts.length === 1 && NOISE.test(parts[0])) return []; // a class that is only "flex" or "active" says how, not what
  if (parts.some((w) => w.length >= 5 && /\d/.test(w) && /[a-z]/.test(w))) return []; // a generated class (css-1a2b3c) is nobody's name
  const out = parts
    .map((w) => SPELL[w] || w)
    .filter((w) => !/\d/.test(w)) // utility steps (p4, w12) say nothing
    .filter((w) => w.length > 2) // two-letter prefixes (hm-, sb-) that weren't spelled out
    .filter((w) => /[aeiouy]/.test(w)); // letters with no vowel among them are an abbreviation (pjc), not a word
  return out.slice(0, 3);
}

export function plainName({ tag = "", id = "", classes = [], role = "", label = "", text = "", type = "", leaf = false } = {}) {
  const t = String(tag).toLowerCase();
  const said = tidy(label);
  const box = !leaf && ["div", "section", "article", "li", "ul", "ol", "main", "aside", "nav", "header", "footer", "form"].includes(t);
  // a control or a leaf is what the page calls it. A box is too, when that is a name ("Projects")
  // and not a sentence about what clicking it does ("Open Acquisition of Northshore Logistics").
  if (said && (!box || said.length <= 28)) return clip(said);
  const own = tidy(text);
  // text, buttons and links are what they say
  if (own && (leaf || t === "button" || t === "a" || /^h[1-6]$/.test(t) || t === "label" || t === "p")) return clip(own);
  if (t === "input") return INPUT[String(type).toLowerCase()] || KIND.input;
  const named = [id, ...classes].map(words).find((w) => w.length);
  const kind = ROLE[String(role).toLowerCase()] || KIND[t];
  // a thing with a kind of its own (a button, an image, a list) is that, unless it's a plain box
  if (kind && !["div", "section", "span", "article"].includes(t) && !named) return kind;
  if (named) {
    const s = named.join(" ");
    return clip(s[0].toUpperCase() + s.slice(1));
  }
  return kind || (said ? clip(said) : "Group");
}

// What a control made of several pieces of text says. The pieces are read with a space between
// them (run together they made "The Salt RoadIlse MarenTravel"); a whole card that is one button
// says too much to be a name, so it goes by its first piece, which is its title.
export function saidBy(pieces = []) {
  const parts = pieces.map(tidy).filter(Boolean);
  const all = parts.join(" ");
  return all.length > 28 && parts.length > 1 && parts[0].length >= 3 ? parts[0] : all;
}

// A layer named from its selector alone, for places that have no element to read (a branch's
// changes, a request's target): the last part of the selector is the layer ("#hmGrid" → Grid,
// ".shell .crumb" → Breadcrumb, "button.primary" → Button).
export function nameFromSelector(selector) {
  const last = String(selector || "").trim().split(/\s*[>+~]\s*|\s+/).filter(Boolean).pop() || "";
  const bare = last.replace(/::?[\w-]+(\([^)]*\))?/g, "").replace(/\[[^\]]*\]/g, "");
  const tag = /^[a-zA-Z][\w-]*/.exec(bare)?.[0] || "div";
  const id = /#([\w-]+)/.exec(bare)?.[1] || "";
  const classes = [...bare.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  return plainName({ tag, id, classes });
}
// A CSS property as a word or two ("background-color" → Background colour), and a value without
// the parts that are about the stylesheet, not the design (!important).
export const propWords = (prop) => {
  const s = String(prop || "").replace(/^--/, "").replace(/-/g, " ").replace(/\bcolor\b/g, "colour").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "";
};
export const plainValue = (v) => String(v ?? "").replace(/\s*!important\b/gi, "").trim();

// One of a branch's changes, as a person reads it in the review: the layer by its name and the
// property in words. c: { kind, key, label } from the server (a style's key is "selector|property",
// a text edit's is "text:selector"). → { name, tip }: tip is the selector, for a tooltip.
export function changeName(c = {}) {
  const key = String(c.key || "");
  if (c.kind === "style" && key.includes("|")) {
    const cut = key.lastIndexOf("|");
    return { name: `${nameFromSelector(key.slice(0, cut))} · ${propWords(key.slice(cut + 1))}`, tip: key.slice(0, cut) };
  }
  if (c.kind === "setting" && key.startsWith("text:")) return { name: `Text of ${nameFromSelector(key.slice(5))}`, tip: key.slice(5) };
  return { name: String(c.label || key), tip: "" };
}

// the facts plainName needs, read off an element (in the prototype's own document)
export function nameOf(el) {
  if (!el || el.nodeType !== 1) return "Layer";
  let text = "";
  for (const n of el.childNodes) if (n.nodeType === 3) text += n.nodeValue;
  const leaf = !el.children.length;
  // a button or link says what its contents say, not only its own text nodes
  if (!tidy(text) && (el.localName === "button" || el.localName === "a" || /^h[1-6]$/.test(el.localName)) && el.textContent.length < 200) {
    const pieces = [];
    const walk = el.ownerDocument.createTreeWalker(el, 4); // text nodes
    for (let n = walk.nextNode(); n; n = walk.nextNode()) pieces.push(n.nodeValue);
    text = saidBy(pieces);
  }
  return plainName({
    tag: el.localName,
    id: el.id,
    classes: [...el.classList],
    role: el.getAttribute("role") || "",
    label: el.getAttribute("aria-label") || el.getAttribute("alt") || el.getAttribute("title") || el.getAttribute("placeholder") || "",
    text,
    type: el.getAttribute("type") || "",
    leaf,
  });
}
