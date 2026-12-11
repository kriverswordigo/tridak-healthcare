/* Tri-DAK Healthcare Consultancy - menu drawer and enquiry form */
(function () {
  "use strict";

  /* ---------------------------------------------------------- drawer */
  var openBtn = document.getElementById("menuOpen");
  var drawer = document.getElementById("drawer");
  var closeBtn = document.getElementById("menuClose");
  var scrim = document.getElementById("scrim");
  var lastFocus = null;

  function openDrawer() {
    if (!drawer) return;
    lastFocus = document.activeElement;
    drawer.hidden = false;
    scrim.hidden = false;
    document.body.classList.add("drawer-open");
    document.body.style.overflow = "hidden";
    drawer.setAttribute("aria-hidden", "false");
    if (openBtn) openBtn.setAttribute("aria-expanded", "true");
    window.requestAnimationFrame(function () {
      var first = drawer.querySelector(".drawer-close");
      if (first) first.focus();
    });
  }

  function closeDrawer() {
    if (!drawer) return;
    document.body.classList.remove("drawer-open");
    document.body.style.overflow = "";
    drawer.setAttribute("aria-hidden", "true");
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
    window.setTimeout(function () {
      drawer.hidden = true;
      if (scrim) scrim.hidden = true;
    }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (openBtn) openBtn.addEventListener("click", openDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
  if (scrim) scrim.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("drawer-open")) closeDrawer();
    if (e.key === "Tab" && document.body.classList.contains("drawer-open") && drawer) {
      var f = drawer.querySelectorAll('a[href], button:not([disabled])');
      if (!f.length) return;
      var first = f[0];
      var last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // close the drawer when a link inside it is followed
  if (drawer) {
    drawer.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (a) closeDrawer();
    });
  }

  /* ---------------------------------------------------------- enquiry form */
  var WA_NUMBER = "917017946868";

  function digits(s) {
    return (s || "").replace(/[^0-9]/g, "");
  }

  function statusEl(form) {
    var id = form.id.replace(/-form$/, "-status");
    return document.getElementById(id);
  }

  function setStatus(form, kind, text) {
    var el = statusEl(form);
    if (!el) return;
    el.className = "form-status " + kind;
    el.textContent = text;
  }

  function whatsappText(form) {
    var d = new FormData(form);
    var lines = ["Website enquiry"];
    var map = [
      ["name", "Name"],
      ["organisation", "Hospital / lab"],
      ["phone", "Phone"],
      ["email", "Email"],
      ["service", "Service"],
      ["message", "Details"]
    ];
    map.forEach(function (pair) {
      var v = (d.get(pair[0]) || "").toString().trim();
      if (v) lines.push(pair[1] + ": " + v);
    });
    return lines.join("\n");
  }

  document.querySelectorAll("form.enq").forEach(function (form) {
    var endpoint = (form.getAttribute("action") || "").trim();
    var btn = form.querySelector('button[type="submit"]');
    var live = endpoint && endpoint.indexOf("REPLACE") === -1;
    var ajaxUrl = endpoint.replace("https://formsubmit.co/", "https://formsubmit.co/ajax/");

    if (!live && btn) {
      btn.textContent = "Send on WhatsApp";
      var note = form.querySelector(".form-note");
      if (note) note.textContent = "Opens WhatsApp with your details filled in, ready to send.";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = new FormData(form);
      var name = (d.get("name") || "").toString().trim();
      var phone = digits(d.get("phone"));
      var message = (d.get("message") || "").toString().trim();
      var email = (d.get("email") || "").toString().trim();

      if (!name) {
        setStatus(form, "err", "Please add your name.");
        form.querySelector('[name="name"]').focus();
        return;
      }
      if (phone.length < 10) {
        setStatus(form, "err", "Please add a phone number with at least 10 digits.");
        form.querySelector('[name="phone"]').focus();
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setStatus(form, "err", "That email address looks incomplete.");
        form.querySelector('[name="email"]').focus();
        return;
      }
      if (message.length < 10) {
        setStatus(form, "err", "Please tell us a little about what you need.");
        form.querySelector('[name="message"]').focus();
        return;
      }
      if (d.get("_gotcha")) return; // honeypot

      if (!live) {
        var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(whatsappText(form));
        window.open(url, "_blank", "noopener");
        setStatus(form, "ok", "Opening WhatsApp with your details. If nothing opens, call us on 70179 46868.");
        return;
      }

      var service = (d.get("service") || "").toString().trim();
      var payload = {
        name: name,
        organisation: (d.get("organisation") || "").toString().trim(),
        phone: (d.get("phone") || "").toString().trim(),
        email: email,
        service: service,
        message: message,
        "Page sent from": location.pathname + location.hash,
        _subject: (d.get("_subject") || "Website enquiry").toString(),
        _template: "table",
        _captcha: "false",
        _replyto: email
      };

      function sendOnce() {
        var controller = window.AbortController ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 25000) : null;
        return fetch(ajaxUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        }).then(function (r) {
          if (timer) clearTimeout(timer);
          return r.json().catch(function () { return {}; }).then(function (j) {
            return { status: r.status, ok: r.ok, body: j };
          });
        }, function (err) {
          if (timer) clearTimeout(timer);
          throw err;
        });
      }

      if (btn) {
        btn.disabled = true;
        btn.dataset.label = btn.textContent;
        btn.textContent = "Sending...";
      }
      setStatus(form, "wait", "Sending your enquiry...");

      sendOnce().catch(function () {
        setStatus(form, "wait", "Still sending, one more try...");
        return sendOnce();
      }).then(function (res) {
        var ok = res.ok && res.body && (res.body.success === "true" || res.body.success === true || res.body.ok === true);
        if (ok) {
          form.reset();
          setStatus(form, "ok", "Thank you. Your enquiry has reached us and we will get back to you shortly.");
        } else if (res.status === 400) {
          setStatus(form, "err", (res.body && res.body.error ? res.body.error : "Please check the details and try again."));
        } else if (res.status === 429) {
          setStatus(form, "err", (res.body && res.body.error) || "Too many messages just now. Please call us on 70179 46868.");
        } else {
          setStatus(form, "err", "We could not send that just now. Please call or WhatsApp 70179 46868, or try again in a minute.");
        }
      }).catch(function () {
        setStatus(form, "err", "We could not reach the server. Please call or WhatsApp 70179 46868.");
      }).then(function () {
        if (btn) {
          btn.disabled = false;
          btn.textContent = btn.dataset.label || "Send enquiry";
        }
      });
    });
  });
})();
