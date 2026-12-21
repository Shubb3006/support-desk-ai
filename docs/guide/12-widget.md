# 12: The embeddable widget (`server/public/widget.js`)

## The idea

A company pastes **one line** into its website:
```html
<script src="https://support-desk-ai-1.onrender.com/widget.js" data-widget-id="wdg_a81de5…" async></script>
```
1. The visitor's browser downloads `widget.js` from **our** server (Render serves it with `express.static`).
2. The script runs **inside the company's page**.
3. It reads its own `data-widget-id`, fetches the widget's colour and welcome text, and draws the 💬 bubble.
4. Messages go to `POST /api/v1/chat` on our server.

This is how Intercom, Crisp and Drift work.

**Why the code isn't copied into the company's site:** we can fix bugs or add features in `widget.js` and **every** website gets the update on the next page load. The company never touches their HTML again.

## Constraints of running on someone else's website

| Constraint | Our solution |
|---|---|
| We don't know what's on the page (React? jQuery? nothing?) | **plain JavaScript**, no framework, no build step |
| Our variables could clash with theirs | **IIFE** |
| Their CSS could break our widget (and ours could break their page) | **Shadow DOM** |
| We must never break their site | every error is caught; failures are silent `console.warn`s |
| Their visitors' data is untrusted, our server text is untrusted | `textContent` only, **no `innerHTML`** |
| Works with any server URL | API origin read from the script's own `src` |

## 1. IIFE: private scope
```js
(function () {
    "use strict";
    // all our variables live here
})();
```
**Immediately Invoked Function Expression**: a function defined and called at once. Variables inside are **local**, so our `var API` can't overwrite the company's `API` variable, and vice versa. Modern equivalent: an ES module (`<script type="module">`), but IIFEs work everywhere.

## 2. `document.currentScript`: who am I?
```js
var script = document.currentScript;          // the <script> tag running right now
if (!script) return;
var widgetId = script.dataset.widgetId;        // data-widget-id → dataset.widgetId (camelCase)
if (!widgetId) { console.warn("[chatbot] Missing data-widget-id on the <script> tag."); return; }

var API = new URL(script.src).origin + "/api/v1";
```
- `currentScript` is only set **while the script first runs**. It's `null` inside callbacks later, so we read it at the very top.
- `data-*` attributes are the standard way to pass settings to a script.
- **No hardcoded URL:** the script was downloaded from our server, so its own `src` tells it where the API is. The same file works on localhost and on Render. (That's why the old embed with `localhost:5001` had to be re-copied after deploying.)

## 3. Duplicate guard
```js
window.__chatbotWidgets = window.__chatbotWidgets || {};
if (window.__chatbotWidgets[widgetId]) return;
window.__chatbotWidgets[widgetId] = true;
```
If the company pastes the tag twice, only one bubble appears. This is the **one** global we create, with an unlikely name.

## 4. Session continuity with localStorage
```js
var SESSION_KEY = "chatbot:" + widgetId + ":session";
var HISTORY_KEY = "chatbot:" + widgetId + ":history";

function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function save(key, value) { try { localStorage.setItem(key, value); } catch (e) { } }
```
- The **first** message is sent without a `sessionId`; the server creates one (`randomUUID()`) and returns it. We save it, and later messages include it → the server appends them to the **same** `Conversation` and uses the history for follow-ups.
- The last 50 messages are saved too, so reloading the page **shows the chat again**.
- Keys include the `widgetId`, so two widgets on one site don't mix.
- `try/catch` around storage: in private mode or with blocked storage, `localStorage` can **throw**. The chat still works, just without memory.
- **localStorage is per origin:** the data belongs to the company's domain, not ours. Each visitor's browser has its own session.

## 5. Shadow DOM: style isolation
```js
var host = document.createElement("div");
document.body.appendChild(host);
var root = host.attachShadow({ mode: "open" });
var style = document.createElement("style");
style.textContent = buildStyles(color, onColor);
root.appendChild(style);
// launcher, panel… are appended to `root`
```
A **shadow root** is a separate DOM tree with its **own CSS scope**:
- The company's `button { background: red !important }` does **not** reach our buttons.
- Our `.panel { … }` does **not** affect their elements with class `panel`.
- `:host { all: initial; }` resets inherited styles (fonts, colours) at the boundary.

**Alternative: an iframe.** Even stronger isolation (separate page and JS), but heavier, harder to size and position, and needs postMessage for communication. Shadow DOM is lighter and is enough here.

`z-index: 2147483647` (the max 32-bit integer) keeps the chat above the site's own popups.

## 6. Building the UI without innerHTML: XSS safety
```js
function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;     // ALWAYS plain text
    return node;
}

// "**bold**" → <strong>bold</strong>, safely
function renderFormatted(container, text) {
    var parts = String(text).split(/(\*\*[^*]+\*\*)/g);
    parts.forEach(function (part) {
        if (/^\*\*[^*]+\*\*$/.test(part)) container.appendChild(el("strong", null, part.slice(2, -2)));
        else if (part) container.appendChild(document.createTextNode(part));
    });
}
```
If a PDF (or a tricky question) made the bot output `<img src=x onerror="steal(localStorage)">`, then `innerHTML` would **execute** it **on the company's website**, an XSS attack on their visitors. `textContent` shows it as harmless text. We support exactly one formatting feature (bold) by building elements ourselves.
Line breaks and `- ` bullets display correctly through CSS `white-space: pre-wrap`.

## 7. Readable text on any brand colour
```js
function textColorFor(hex) {
    var n = parseInt(hex.replace("#", ""), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var brightness = (r * 299 + g * 587 + b * 114) / 1000;      // YIQ perceived brightness
    return brightness > 160 ? "#111827" : "#ffffff";
}
```
A company picks yellow → dark text; navy → white text. Green counts more than blue because human eyes are more sensitive to it.

## 8. Sending a message
```js
fetch(API + "/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  .then(…)
  // 429 → "You're sending messages too fast…"
  // 403/404 → "Chat is currently unavailable."
  // network error → "Can't reach the server…"
  .finally(() => { sending = false; sendBtn.disabled = false; input.focus(); });
```
- A `sending` flag + disabled button prevent double-sends.
- A typing indicator (three animated dots) while waiting.
- `e.preventDefault()` on submit: a `<form>` would otherwise **reload the company's page**.
- `MAX_QUESTION_LENGTH = 500` matches the server's zod limit.

**CORS:** the company's site (for example `acme.com`) calls our API, which is a different origin. That's why `/chat` and `/widgets/public` use `origin: "*"`. They don't use cookies or tokens, so `*` is safe.

## 9. Starting up
```js
function init() {
    fetch(API + "/widgets/public/" + encodeURIComponent(widgetId))
        .then((res) => { if (!res.ok) throw new Error("Widget not available (HTTP " + res.status + ")"); return res.json(); })
        .then((json) => mount(json.data))
        .catch((err) => console.warn("[chatbot] " + err.message));      // quiet failure
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
```
- The public endpoint returns **only** `name`, `welcomeMessage`, `primaryColor`: never the tenant id or anything private.
- Inactive or deleted widget → 404 → **no bubble at all** (that's what the dashboard toggle does).
- `async` on the script tag: the browser doesn't wait for our file before rendering the company's page. `readyState` handling ensures `document.body` exists before we add the bubble.
- `encodeURIComponent` keeps a weird id from breaking the URL.

## 10. Mobile
A CSS media query below 480px makes the panel **full screen**, which is how chat widgets behave on phones.

## 11. When a website's own CSP blocks us
Sites with a strict **Content Security Policy** must allow our domain:
```
script-src  'self' https://support-desk-ai-1.onrender.com
connect-src 'self' https://support-desk-ai-1.onrender.com
```
We hit this ourselves on `test.html`, where helmet's CSP (`script-src 'self'`) blocked a `localhost` script (chapter 13).

## Check yourself
1. Walk through what happens from "page loads" to "bubble visible".
2. Why an IIFE? What would go wrong without one?
3. Why must `document.currentScript` be read at the top?
4. How does the widget know the API URL without hardcoding it?
5. How does a conversation continue across page reloads?
6. Shadow DOM vs iframe: one advantage of each.
7. Why is `innerHTML` dangerous **here** in particular?
8. Why can `/chat` use CORS `*` safely?
9. What happens if the widget is switched off in the dashboard?
