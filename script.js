"use strict";

/* Lets the CSS hide sections for the scroll animation. If this file fails to load,
   nothing is hidden and the page still shows everything. */
document.documentElement.classList.add("js");


/* Set this to a form service URL (e.g. Formspree) to really send forms.
   While it is empty, submissions are saved in this browser only (demo mode). */
const FORM_ENDPOINT = "";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* ---------- Mobile menu ----------
   The open/close itself is done in CSS with a hidden checkbox, so it works even
   if this script fails. JavaScript only adds the extras below. */
const navCheck = $("#nav-check");
const navList = $("#nav-list");
const closeMenu = () => { navCheck.checked = false; };
$$("a", navList).forEach(a => a.addEventListener("click", closeMenu));
document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
document.addEventListener("click", e => {          // tap outside the menu closes it
    if (!e.target.closest(".main-nav")) closeMenu();
});

/* ---------- Highlight current section in the menu ---------- */
const navLinks = $$("a", navList);
const sectionIds = navLinks.map(a => a.getAttribute("href").slice(1));
function updateActive() {
    let current = "home";
    const y = window.scrollY + window.innerHeight * 0.35;
    sectionIds.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) current = id;
    });
    navLinks.forEach(a => {
        const on = a.getAttribute("href") === "#" + current;
        a.classList.toggle("active", on);
        on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    });
}

/* ---------- Back to top ---------- */
const toTop = $("#to-top");
toTop.addEventListener("click", () => window.scrollTo({ top: 0 }));
window.addEventListener("scroll", () => {
    toTop.classList.toggle("show", window.scrollY > 300);
    updateActive();
}, { passive: true });
updateActive();

/* ---------- Where to Buy filter ---------- */
const filterBtns = $$(".filters button");
filterBtns.forEach(btn => btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    const f = btn.dataset.filter;
    $$("#where-to-buy .card").forEach(card => {
        card.hidden = f !== "all" && !card.dataset.area.split(" ").includes(f);
    });
}));

/* ---------- Products: "Order this" fills the order form ---------- */
$$(".order-pick").forEach(btn => btn.addEventListener("click", () => {
    $("#product").value = btn.dataset.product;
    updateSummary();
    $("#order").scrollIntoView();
    $("#quantity").focus({ preventScroll: true });
}));

/* ---------- Order form: business field + live summary + date ---------- */
const customerType = $("#customer-type");
const businessWrap = $("#business-wrap");
const businessInput = $("#business-name");
customerType.addEventListener("change", () => {
    const isBiz = customerType.value === "business";
    businessWrap.hidden = !isBiz;
    businessInput.required = isBiz;
    if (!isBiz) { businessInput.value = ""; businessInput.classList.remove("invalid"); }
});

const dateInput = $("#delivery-date");
const todayStr = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};
dateInput.min = todayStr();

const summary = $("#order-summary");
function updateSummary() {
    const p = $("#product"), r = $("#region");
    if (!p.value) { summary.textContent = "Choose a product to see your order summary."; return; }
    const qty = parseInt($("#quantity").value, 10) || 0;
    let text = `${qty} × ${p.options[p.selectedIndex].text}`;
    if (r.value) text += ` to ${r.options[r.selectedIndex].text}`;
    if (dateInput.value) text += ` on ${dateInput.value}`;
    if (r.value === "other") text += ". We will check availability for your area";
    summary.textContent = text;
}
["product", "quantity", "region", "delivery-date"].forEach(id => {
    $("#" + id).addEventListener("input", updateSummary);
    $("#" + id).addEventListener("change", updateSummary);
});

/* ---------- Validation ---------- */
function fieldValid(el) {
    const v = el.value.trim();
    if (el.required && !v) return false;
    if (!v) return true;
    if (el.dataset.type === "phone") return /^(09|\+639)\d{9}$/.test(v.replace(/[\s-]/g, ""));
    if (el.dataset.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (el.type === "number") { const n = Number(v); return Number.isInteger(n) && n >= +el.min && n <= +el.max; }
    if (el.type === "date") return v >= todayStr();
    return true;
}
function validate(form) {
    let first = null;
    $$("input, select, textarea", form).forEach(el => {
        const ok = fieldValid(el);
        el.classList.toggle("invalid", !ok);
        el.setAttribute("aria-invalid", String(!ok));
        if (!ok && !first) first = el;
    });
    if (first) first.focus();
    return !first;
}

/* ---------- Submit all three forms ---------- */
const messages = {
    order: "Thank you! Your order request has been received. We will contact you to confirm.",
    wholesale: "Thank you! Your inquiry has been received. We will contact you with the right person.",
    contact: "Thank you! Your message has been sent to our regional office."
};

$$("form[data-form]").forEach(form => {
    const msg = $(".form-message", form);
    const btn = $("button[type=submit]", form);

    // clear error as soon as the person fixes the field
    form.addEventListener("input", e => {
        if (e.target.classList.contains("invalid") && fieldValid(e.target)) e.target.classList.remove("invalid");
    });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        msg.hidden = true;
        msg.classList.remove("error");
        if (!validate(form)) {
            msg.textContent = "Please fix the highlighted fields and try again.";
            msg.classList.add("error");
            msg.hidden = false;
            return;
        }

        const data = Object.fromEntries(new FormData(form));
        data.form = form.dataset.form;
        data.sent_at = new Date().toISOString();

        const label = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Sending...";
        try {
            if (FORM_ENDPOINT) {
                const res = await fetch(FORM_ENDPOINT, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Accept": "application/json" },
                    body: JSON.stringify(data)
                });
                if (!res.ok) throw new Error("Server replied " + res.status);
            } else {
                try {
                    const key = "bmc_" + data.form;
                    const list = JSON.parse(localStorage.getItem(key) || "[]");
                    list.push(data);
                    localStorage.setItem(key, JSON.stringify(list));
                } catch (_) { /* storage may be blocked; ignore */ }
            }
            msg.textContent = messages[data.form];
            form.reset();
            businessWrap.hidden = true;
            businessInput.required = false;
            updateSummary();
        } catch (err) {
            msg.textContent = "We could not send your request. Check your connection and try again.";
            msg.classList.add("error");
        } finally {
            btn.disabled = false;
            btn.textContent = label;
            msg.hidden = false;
        }
    });
});

/* ---------- Scroll animation: sections slide up when they enter the screen ---------- */
const revealEls = $$(".about, .highlights, .panel, .order");
if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries, obs) => {
        entries.forEach(en => {
            if (en.isIntersecting) { en.target.classList.add("in"); obs.unobserve(en.target); }
        });
    }, { threshold: 0.08 });
    revealEls.forEach(el => { el.classList.add("reveal"); io.observe(el); });
}

/* ---------- Footer year ---------- */
$("#year").textContent = new Date().getFullYear();
