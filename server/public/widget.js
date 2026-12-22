/*
 * Embeddable support chat widget.
 *
 * A company pastes ONE line into its website:
 *   <script src="https://YOUR-SERVER/widget.js" data-widget-id="wdg_…" async></script>
 *
 * The customer's browser downloads this file from our server and runs it
 * inside the company's page. Everything below builds the chat bubble.
 *
 * Plain JavaScript on purpose: we can't assume React, Tailwind or anything
 * else exists on someone else's website.
 */

// IIFE = (function () { … })();
// Everything inside is private, so our variables can never clash with
// variables on the company's website.
(function () {
    "use strict";

    // ─────────────────────────────────────────────────────────────
    // 1. CONFIG: who are we, and where is our server?
    // ─────────────────────────────────────────────────────────────

    // The <script> tag that is running right now (ours).
    // Must be read at the very top: after any `await` it becomes null.
    var script = document.currentScript;
    if (!script) return;

    // data-widget-id="wdg_…"  →  script.dataset.widgetId
    var widgetId = script.dataset.widgetId;
    if (!widgetId) {
        console.warn("[chatbot] Missing data-widget-id on the <script> tag.");
        return; // fail quietly: never break the company's website
    }

    // This file was loaded FROM our server, so its own URL tells us where
    // the API is. No hardcoded "localhost": works after deploy unchanged.
    var API = new URL(script.src).origin + "/api/v1";

    // If the company pastes the tag twice, don't create two bubbles.
    window.__chatbotWidgets = window.__chatbotWidgets || {};
    if (window.__chatbotWidgets[widgetId]) return;
    window.__chatbotWidgets[widgetId] = true;

    // localStorage keys, per widget, so two widgets on one site don't mix.
    var SESSION_KEY = "chatbot:" + widgetId + ":session";
    var HISTORY_KEY = "chatbot:" + widgetId + ":history";
    var MAX_SAVED_MESSAGES = 50;
    var MAX_QUESTION_LENGTH = 500; // same limit as the server's zod schema

    // ─────────────────────────────────────────────────────────────
    // 2. SAFE STORAGE: localStorage can throw (private mode, blocked
    //    cookies), so every access is wrapped in try/catch.
    // ─────────────────────────────────────────────────────────────
    function load(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }
    function save(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    }
    function loadHistory() {
        try { return JSON.parse(load(HISTORY_KEY) || "[]"); } catch (e) { return []; }
    }

    // ─────────────────────────────────────────────────────────────
    // 3. SMALL HELPERS
    // ─────────────────────────────────────────────────────────────

    // Pick black or white text so it's readable on the brand colour.
    function textColorFor(hex) {
        var n = parseInt(hex.replace("#", ""), 16);
        var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        var brightness = (r * 299 + g * 587 + b * 114) / 1000; // standard YIQ formula
        return brightness > 160 ? "#111827" : "#ffffff";
    }

    // Create an element in one line: el("div", "my-class", "text")
    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    // Turn "**bold**" from the AI into <strong>bold</strong> SAFELY.
    // We never use innerHTML with server text: if an answer contained
    // "<img onerror=…>", innerHTML would RUN it on the company's site (XSS).
    // textContent / createTextNode always treat text as plain text.
    function renderFormatted(container, text) {
        var parts = String(text).split(/(\*\*[^*]+\*\*)/g);
        parts.forEach(function (part) {
            if (/^\*\*[^*]+\*\*$/.test(part)) {
                container.appendChild(el("strong", null, part.slice(2, -2)));
            } else if (part) {
                container.appendChild(document.createTextNode(part));
            }
        });
    }

    // ─────────────────────────────────────────────────────────────
    // 4. STYLES: live inside the Shadow DOM, so the company's CSS can't
    //    break our widget, and our CSS can't break their page.
    // ─────────────────────────────────────────────────────────────
    function buildStyles(color, onColor) {
        return (
            ":host { all: initial; }" +
            "* { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }" +

            /* launcher bubble */
            ".launcher { position: fixed; right: 20px; bottom: 20px; width: 56px; height: 56px; border-radius: 50%;" +
            "  border: none; cursor: pointer; background: " + color + "; color: " + onColor + "; font-size: 26px;" +
            "  box-shadow: 0 6px 20px rgba(0,0,0,.25); display: flex; align-items: center; justify-content: center;" +
            "  transition: transform .15s ease; z-index: 2147483646; }" +
            ".launcher:hover { transform: scale(1.06); }" +
            ".launcher:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }" +

            /* chat window */
            ".panel { position: fixed; right: 20px; bottom: 88px; width: 360px; height: 540px; max-height: calc(100vh - 110px);" +
            "  background: #fff; border-radius: 16px; box-shadow: 0 12px 40px rgba(0,0,0,.22); display: flex; flex-direction: column;" +
            "  overflow: hidden; z-index: 2147483647; opacity: 0; transform: translateY(12px) scale(.98); pointer-events: none;" +
            "  transition: opacity .18s ease, transform .18s ease; }" +
            ".panel.open { opacity: 1; transform: none; pointer-events: auto; }" +

            ".header { background: " + color + "; color: " + onColor + "; padding: 14px 16px; display: flex; align-items: center; gap: 10px; }" +
            ".avatar { width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.25); display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }" +
            ".title { font-weight: 600; font-size: 15px; line-height: 1.2; }" +
            ".subtitle { font-size: 12px; opacity: .85; }" +
            ".close { margin-left: auto; background: transparent; border: none; color: inherit; font-size: 20px; cursor: pointer; padding: 4px 8px; border-radius: 8px; line-height: 1; }" +
            ".close:hover { background: rgba(255,255,255,.2); }" +

            ".messages { flex: 1; overflow-y: auto; padding: 16px; background: #f9fafb; display: flex; flex-direction: column; gap: 10px; }" +
            ".msg { max-width: 82%; padding: 9px 13px; border-radius: 16px; font-size: 14px; line-height: 1.45; white-space: pre-wrap; word-wrap: break-word; }" +
            ".msg.user { align-self: flex-end; background: " + color + "; color: " + onColor + "; border-bottom-right-radius: 4px; }" +
            ".msg.bot { align-self: flex-start; background: #fff; color: #1f2937; border: 1px solid #e5e7eb; border-bottom-left-radius: 4px; }" +
            ".msg.error { align-self: center; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; font-size: 13px; }" +

            /* typing dots */
            ".typing { display: inline-flex; gap: 4px; padding: 12px 14px; }" +
            ".typing span { width: 7px; height: 7px; border-radius: 50%; background: #9ca3af; animation: blink 1.2s infinite ease-in-out; }" +
            ".typing span:nth-child(2) { animation-delay: .2s; } .typing span:nth-child(3) { animation-delay: .4s; }" +
            "@keyframes blink { 0%, 80%, 100% { opacity: .3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }" +

            ".form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #e5e7eb; background: #fff; }" +
            ".input { flex: 1; border: 1px solid #d1d5db; border-radius: 999px; padding: 10px 14px; font-size: 14px; outline: none; color: #111827; background: #fff; }" +
            ".input:focus { border-color: " + color + "; box-shadow: 0 0 0 3px " + color + "33; }" +
            ".send { width: 40px; height: 40px; border-radius: 50%; border: none; background: " + color + "; color: " + onColor + "; cursor: pointer; font-size: 16px; flex-shrink: 0; }" +
            ".send:disabled { opacity: .5; cursor: not-allowed; }" +

            ".footer { font-size: 11px; color: #9ca3af; text-align: center; padding: 0 10px 8px; background: #fff; }" +

            /* phones: the window fills the screen */
            "@media (max-width: 480px) {" +
            "  .panel { right: 0; bottom: 0; width: 100vw; height: 100%; max-height: 100%; border-radius: 0; }" +
            "  .launcher.hidden-mobile { display: none; }" +
            "}"
        );
    }

    // ─────────────────────────────────────────────────────────────
    // 5. BUILD THE UI (only after we know the widget is active)
    // ─────────────────────────────────────────────────────────────
    function mount(config) {
        var color = /^#[0-9a-fA-F]{6}$/.test(config.primaryColor) ? config.primaryColor : "#2563eb";
        var onColor = textColorFor(color);

        // A host <div> on their page, with a Shadow DOM inside it:
        // a sealed box for our HTML + CSS.
        var host = el("div");
        host.id = "chatbot-widget-" + widgetId;
        var root = host.attachShadow({ mode: "open" });

        var style = el("style");
        style.textContent = buildStyles(color, onColor);
        root.appendChild(style);

        // launcher bubble
        var launcher = el("button", "launcher", "💬");
        launcher.type = "button";
        launcher.setAttribute("aria-label", "Open chat");

        // panel
        var panel = el("div", "panel");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", config.name + " chat");

        var header = el("div", "header");
        var avatar = el("div", "avatar", "🤖");
        var titles = el("div");
        titles.appendChild(el("div", "title", config.name));
        titles.appendChild(el("div", "subtitle", "Typically replies instantly"));
        var closeBtn = el("button", "close", "✕");
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Close chat");
        header.appendChild(avatar);
        header.appendChild(titles);
        header.appendChild(closeBtn);

        var messages = el("div", "messages");
        messages.setAttribute("aria-live", "polite"); // screen readers announce new messages

        var form = el("form", "form");
        var input = el("input", "input");
        input.type = "text";
        input.placeholder = "Type your question…";
        input.maxLength = MAX_QUESTION_LENGTH;
        input.setAttribute("aria-label", "Your question");
        var sendBtn = el("button", "send", "➤");
        sendBtn.type = "submit";
        sendBtn.setAttribute("aria-label", "Send");
        form.appendChild(input);
        form.appendChild(sendBtn);

        // privacy notice: chats are stored on our server
        var footer = el("div", "footer", "Chats are saved to help improve support.");

        panel.appendChild(header);
        panel.appendChild(messages);
        panel.appendChild(form);
        panel.appendChild(footer);
        root.appendChild(panel);
        root.appendChild(launcher);
        document.body.appendChild(host);

        // ── message rendering ──
        function scrollToBottom() {
            messages.scrollTop = messages.scrollHeight;
        }

        function addMessage(role, text) {
            var bubble = el("div", "msg " + role);
            if (role === "bot") renderFormatted(bubble, text);
            else bubble.textContent = text; // user / error text: always plain
            messages.appendChild(bubble);
            scrollToBottom();
            return bubble;
        }

        function showTyping() {
            var bubble = el("div", "msg bot typing");
            bubble.setAttribute("aria-label", "Bot is typing");
            bubble.appendChild(el("span"));
            bubble.appendChild(el("span"));
            bubble.appendChild(el("span"));
            messages.appendChild(bubble);
            scrollToBottom();
            return bubble;
        }

        // ── restore the previous chat (survives page reloads/navigation) ──
        var history = loadHistory();
        addMessage("bot", config.welcomeMessage);
        history.forEach(function (m) { addMessage(m.role, m.text); });

        function remember(role, text) {
            history.push({ role: role, text: text });
            if (history.length > MAX_SAVED_MESSAGES) history = history.slice(-MAX_SAVED_MESSAGES);
            save(HISTORY_KEY, JSON.stringify(history));
        }

        // ── open / close ──
        function open() {
            panel.classList.add("open");
            launcher.classList.add("hidden-mobile");
            launcher.textContent = "✕";
            launcher.setAttribute("aria-label", "Close chat");
            scrollToBottom();
            setTimeout(function () { input.focus(); }, 50);
        }
        function close() {
            panel.classList.remove("open");
            launcher.classList.remove("hidden-mobile");
            launcher.textContent = "💬";
            launcher.setAttribute("aria-label", "Open chat");
        }
        function isOpen() { return panel.classList.contains("open"); }

        launcher.addEventListener("click", function () { isOpen() ? close() : open(); });
        closeBtn.addEventListener("click", close);
        panel.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

        // ── let the host page open the chat from its own button ──
        // e.g. window.dispatchEvent(new CustomEvent("supportdesk:open", { detail: { widgetId: "wdg_…" } }))
        // (no widgetId in detail = open every widget on the page)
        window.addEventListener("supportdesk:open", function (e) {
            if (!e.detail || !e.detail.widgetId || e.detail.widgetId === widgetId) open();
        });
        // tell the page we're drawn and ready
        window.dispatchEvent(new CustomEvent("supportdesk:ready", { detail: { widgetId: widgetId } }));

        // ── sending a question ──
        var sending = false;

        form.addEventListener("submit", function (e) {
            e.preventDefault(); // don't reload the company's page
            var question = input.value.trim();
            if (!question || sending) return;

            sending = true;
            input.value = "";
            sendBtn.disabled = true;

            addMessage("user", question);
            remember("user", question);
            var typing = showTyping();

            var body = { widgetId: widgetId, question: question };
            var sessionId = load(SESSION_KEY);
            if (sessionId) body.sessionId = sessionId; // continue the same conversation

            fetch(API + "/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            })
                .then(function (res) {
                    return res.json().catch(function () { return {}; }).then(function (data) {
                        return { status: res.status, ok: res.ok, data: data };
                    });
                })
                .then(function (r) {
                    typing.remove();
                    if (!r.ok) {
                        var msg =
                            r.status === 429 ? "You're sending messages too fast. Please wait a moment." :
                            r.status === 403 || r.status === 404 ? "Chat is currently unavailable." :
                            (r.data && r.data.message) || "Something went wrong. Please try again.";
                        addMessage("error", msg);
                        return;
                    }
                    // the server gives us a sessionId on the first message: keep it
                    if (r.data.sessionId) save(SESSION_KEY, r.data.sessionId);
                    addMessage("bot", r.data.answer);
                    remember("bot", r.data.answer);
                })
                .catch(function () {
                    typing.remove();
                    addMessage("error", "Can't reach the server. Check your connection and try again.");
                })
                .finally(function () {
                    sending = false;
                    sendBtn.disabled = false;
                    input.focus();
                });
        });
    }

    // ─────────────────────────────────────────────────────────────
    // 6. START: fetch the widget's public settings, then draw it.
    //    Inactive / unknown widget → 404 → no bubble at all.
    // ─────────────────────────────────────────────────────────────
    function init() {
        fetch(API + "/widgets/public/" + encodeURIComponent(widgetId))
            .then(function (res) {
                if (!res.ok) throw new Error("Widget not available (HTTP " + res.status + ")");
                return res.json();
            })
            .then(function (json) {
                if (!json || !json.data) throw new Error("Bad config response");
                mount(json.data);
            })
            .catch(function (err) {
                console.warn("[chatbot] " + err.message); // quiet: never break their site
            });
    }

    // With `async`, the page may still be loading when we run.
    // document.body must exist before we can add our bubble.
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
