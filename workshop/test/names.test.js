import { test } from "node:test";
import assert from "node:assert/strict";
import { plainName, saidBy, nameFromSelector, propWords, plainValue, changeName } from "../ui/names.js";

// A layer is called what a designer would call it, not its selector.
test("names: what the page calls it comes first", () => {
  assert.equal(plainName({ tag: "input", label: "Search or chat", classes: ["sb-search"] }), "Search or chat");
  assert.equal(plainName({ tag: "img", label: "  Team   photo ", classes: ["hero"] }), "Team photo");
  assert.equal(plainName({ tag: "button", label: "Close", text: "×" }), "Close");
  // a box's label is its name when it is one, not when it's a sentence about clicking it
  assert.equal(plainName({ tag: "div", id: "pageHome", label: "Projects" }), "Projects");
  assert.equal(plainName({ tag: "div", classes: ["hm-card"], label: "Open Acquisition of Northshore Logistics" }), "Card");
  assert.equal(plainName({ tag: "div", label: "Open Acquisition of Northshore Logistics" }), "Open Acquisition of Northsh…", "with nothing better, the sentence clipped");
  assert.equal(plainName({ tag: "div", label: "Open Acquisition of Northshore Logistics", leaf: true }), "Open Acquisition of Northsh…");
});

test("names: a text layer is named by its text", () => {
  assert.equal(plainName({ tag: "h3", text: "Acquisition of Northshore Logistics", classes: ["hm-ttl"] }), "Acquisition of Northshore L…");
  assert.equal(plainName({ tag: "button", text: "New Project", classes: ["btn", "primary"] }), "New Project");
  assert.equal(plainName({ tag: "span", text: " Active ", leaf: true, classes: ["tag"] }), "Active");
  assert.equal(plainName({ tag: "a", text: "Templates" }), "Templates");
  // a box that merely contains some loose text among other things is not that text
  assert.equal(plainName({ tag: "div", text: "·", classes: ["hm-card"], leaf: false }), "Card");
});

test("names: a container is named after its id or class, read as words", () => {
  assert.equal(plainName({ tag: "div", classes: ["hm-card"] }), "Card");
  assert.equal(plainName({ tag: "div", id: "pageHome" }), "Page home");
  assert.equal(plainName({ tag: "div", id: "poOv" }), "Overlay");
  assert.equal(plainName({ tag: "div", classes: ["crumb"] }), "Breadcrumb");
  assert.equal(plainName({ tag: "div", classes: ["sidebar"] }), "Sidebar");
  assert.equal(plainName({ tag: "div", id: "hmGrid" }), "Grid");
  assert.equal(plainName({ tag: "div", classes: ["grid"] }), "Group", "a class that is only a layout word is not a name");
  assert.equal(plainName({ tag: "div", classes: ["active", "open", "nav-item"] }), "Navigation item");
  assert.equal(plainName({ tag: "div", classes: ["content"] }), "Content");
  assert.equal(plainName({ tag: "section", classes: ["project_list_header"] }), "Project list header");
});

test("names: noise is not a name", () => {
  // hashes, utility classes and state classes say nothing: fall back to what kind of thing it is
  assert.equal(plainName({ tag: "div", classes: ["css-1a2b3c", "flex", "p-4"] }), "Group");
  assert.equal(plainName({ tag: "div" }), "Group");
  assert.equal(plainName({ tag: "div", classes: ["pjc-dt"] }), "Group", "an abbreviation nobody can read is not a name");
  assert.equal(plainName({ tag: "div", classes: ["pjc-details"] }), "Details");
  assert.equal(plainName({ tag: "ul", classes: ["x1"] }), "List");
  assert.equal(plainName({ tag: "svg", classes: ["ic"] }), "Icon");
  assert.equal(plainName({ tag: "div", role: "dialog" }), "Dialog");
  assert.equal(plainName({}), "Group");
});

test("names: controls are named by what they are", () => {
  assert.equal(plainName({ tag: "input", type: "checkbox" }), "Checkbox");
  assert.equal(plainName({ tag: "input", type: "text" }), "Field");
  assert.equal(plainName({ tag: "select" }), "Dropdown");
  assert.equal(plainName({ tag: "nav" }), "Navigation");
  assert.equal(plainName({ tag: "nav", classes: ["sidebar"] }), "Sidebar", "a name of its own beats the kind");
  assert.equal(plainName({ tag: "button" }), "Button");
  assert.equal(plainName({ tag: "img" }), "Image");
});

// A card that is one button was named by all its text run together ("The Salt RoadIlse MarenTravel…").
// Its pieces are read with spaces, and a control that says too much goes by its first piece.
test("names: a control made of several pieces of text is read piece by piece", () => {
  assert.equal(saidBy(["Add", " a book"]), "Add a book");
  assert.equal(saidBy(["12", "books"]), "12 books");
  assert.equal(saidBy(["\n  ", "The Salt Road", "Ilse Maren", "Travel", "64% read"]), "The Salt Road");
  assert.equal(plainName({ tag: "button", classes: ["card"], text: saidBy(["The Salt Road", "Ilse Maren", "Travel", "64% read"]) }), "The Salt Road");
  assert.equal(saidBy(["A sentence that is long enough to be clipped on its own"]), "A sentence that is long enough to be clipped on its own");
  assert.equal(saidBy(["OK", "a much longer explanation of what this button will do"]), "OK a much longer explanation of what this button will do");
  assert.equal(saidBy(), "");
});

// The review listed a branch's changes as "#hmGrid · gap" and "none → 32px !important": the
// stylesheet's words. A change names the layer and the property as people say them, with the
// selector kept for a tooltip.
test("names: a branch's change is said in words, not as a selector", () => {
  assert.equal(nameFromSelector("#hmGrid"), "Grid");
  assert.equal(nameFromSelector("div.crumb"), "Breadcrumb");
  assert.equal(nameFromSelector(".shell > .hm-card"), "Card");
  assert.equal(nameFromSelector("button.primary:hover"), "Button");
  assert.equal(nameFromSelector(""), "Group");
  assert.equal(propWords("gap"), "Gap");
  assert.equal(propWords("background-color"), "Background colour");
  assert.equal(plainValue("32px !important"), "32px");
  assert.equal(plainValue(null), "");
  assert.deepEqual(changeName({ kind: "style", key: "#hmGrid|gap", label: "#hmGrid · gap" }), { name: "Grid · Gap", tip: "#hmGrid" });
  assert.deepEqual(changeName({ kind: "setting", key: "text:.hero h1", label: "Text of .hero h1" }), { name: "Text of Heading", tip: ".hero h1" });
  assert.deepEqual(changeName({ kind: "setting", key: "theme", label: "Theme" }), { name: "Theme", tip: "" });
  assert.deepEqual(changeName({ kind: "file", key: "index.html", label: "index.html" }), { name: "index.html", tip: "" });
});
