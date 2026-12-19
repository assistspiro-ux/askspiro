(function () {
  "use strict";

  var cfg = window.ASK_SPIRO_CONFIG || {};
  var states = window.ASK_SPIRO_STATES || [];
  var PLACEHOLDER_KEY = "REPLACE_WITH_WEB3FORMS_ACCESS_KEY";
  var COUNTER_THRESHOLD = 1350;
  var MIN_QUESTION = 20;
  var MAX_QUESTION = 1500;

  function isPreviewMode() {
    var key = cfg.WEB3FORMS_ACCESS_KEY;
    return !key || key === PLACEHOLDER_KEY;
  }

  function uniqueId() {
    return "ask-" + Math.random().toString(36).slice(2, 9);
  }

  function stateOptionsHtml() {
    var html = '<option value="">Choose your state</option>';
    for (var i = 0; i < states.length; i += 1) {
      var s = states[i];
      html += '<option value="' + escapeAttr(s) + '">' + escapeHtml(s) + "</option>";
    }
    return html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  function buildFormMarkup(formId, loadedAt) {
    return (
      '<form class="ask-spiro-form" id="' +
      formId +
      '" novalidate>' +
      '<div class="form-errors" role="alert" aria-live="polite"></div>' +
      '<div class="hp-field" aria-hidden="true">' +
      '<label for="' +
      formId +
      '-company">Company</label>' +
      '<input type="text" tabindex="-1" autocomplete="off" id="' +
      formId +
      '-company" name="company" value="">' +
      "</div>" +
      '<input type="hidden" name="form_loaded_at" value="' +
      loadedAt +
      '">' +
      '<input type="hidden" name="source_page" value="">' +
      '<input type="hidden" name="keep_anonymous" value="no">' +
      '<div class="field">' +
      '<label for="' +
      formId +
      '-name">Your first name <span class="sr-only">(required)</span></label>' +
      '<input type="text" id="' +
      formId +
      '-name" name="first_name" autocomplete="given-name" maxlength="60" required>' +
      '<p class="field-error" id="' +
      formId +
      '-name-err"></p>' +
      "</div>" +
      '<div class="field">' +
      '<label for="' +
      formId +
      '-state">State <span class="sr-only">(required)</span></label>' +
      '<select id="' +
      formId +
      '-state" name="state" required>' +
      stateOptionsHtml() +
      "</select>" +
      '<p class="field-error" id="' +
      formId +
      '-state-err"></p>' +
      "</div>" +
      '<div class="field">' +
      '<label for="' +
      formId +
      '-question">Your question <span class="sr-only">(required)</span></label>' +
      '<textarea id="' +
      formId +
      '-question" name="question" maxlength="1500" rows="5" placeholder="What\'s going on, and what are you trying to decide?" required></textarea>' +
      '<p class="char-counter" id="' +
      formId +
      '-counter" aria-live="polite"></p>' +
      '<p class="field-error" id="' +
      formId +
      '-question-err"></p>' +
      "</div>" +
      '<div class="check-row">' +
      '<input type="checkbox" id="' +
      formId +
      '-anon" name="anonymous">' +
      '<label class="check-label" for="' +
      formId +
      '-anon">Keep my name off the site</label>' +
      "</div>" +
      '<button type="submit">Send my question</button>' +
      "</form>"
    );
  }

  function firstWord(name) {
    var trimmed = String(name || "").trim();
    if (!trimmed) return "";
    return trimmed.split(/\s+/)[0];
  }

  function validate(form) {
    var errors = [];
    var nameEl = form.querySelector('[name="first_name"]');
    var stateEl = form.querySelector('[name="state"]');
    var questionEl = form.querySelector('[name="question"]');
    clearFieldErrors(form);

    var nameVal = nameEl.value.trim();
    if (!nameVal) {
      errors.push({ field: "name", message: "Please add your first name." });
    }

    if (!stateEl.value) {
      errors.push({ field: "state", message: "Please choose your state." });
    }

    var q = questionEl.value.trim();
    if (!q || q.length < MIN_QUESTION) {
      errors.push({
        field: "question",
        message: "Please tell me a bit more about your question.",
      });
    } else if (q.length > MAX_QUESTION) {
      errors.push({
        field: "question",
        message: "Please shorten your question to 1,500 characters.",
      });
    }

    if (errors.length) {
      showErrors(form, errors);
      return false;
    }
    return true;
  }

  function clearFieldErrors(form) {
    form.querySelector(".form-errors").textContent = "";
    var errs = form.querySelectorAll(".field-error");
    for (var i = 0; i < errs.length; i += 1) {
      errs[i].textContent = "";
    }
    var fields = form.querySelectorAll("input, select, textarea");
    for (var j = 0; j < fields.length; j += 1) {
      fields[j].removeAttribute("aria-invalid");
    }
  }

  function showErrors(form, errors) {
    var summary = form.querySelector(".form-errors");
    var messages = [];
    var firstFocus = null;
    for (var i = 0; i < errors.length; i += 1) {
      var e = errors[i];
      messages.push(e.message);
      var errEl = form.querySelector("#" + form.id + "-" + e.field + "-err");
      if (errEl) errEl.textContent = e.message;
      var input = form.querySelector('[name="' + fieldName(e.field) + '"]');
      if (input) {
        input.setAttribute("aria-invalid", "true");
        if (!firstFocus) firstFocus = input;
      }
    }
    summary.textContent = messages.join(" ");
    if (firstFocus) firstFocus.focus();
  }

  function fieldName(key) {
    if (key === "name") return "first_name";
    return key;
  }

  function showSuccess(wrapper, firstName, preview) {
    var inner = wrapper.querySelector(".reply-inner");
    var greeting = firstWord(firstName) || "there";
    var html =
      '<p class="form-success">Thanks, ' +
      escapeHtml(greeting) +
      ". Your question came through. I read every one, but I can&rsquo;t answer them all. If I answer yours on the site, I&rsquo;ll use your first name and state only.</p>";
    if (preview) {
      html +=
        '<p class="form-success-preview">Preview mode: live delivery activates once the Web3Forms access key is added in <code>js/config.js</code>.</p>';
    }
    inner.innerHTML =
      "<h2>Ask Spiro</h2>" +
      '<div class="ornament" aria-hidden="true"><i></i></div>' +
      html +
      '<p class="note">I read every question, but I can&rsquo;t answer them all. If I answer yours on the site, I&rsquo;ll use your first name and state only. <a href="/privacy/">How your question is used</a></p>';
  }

  function honeypotTripped(form) {
    var hp = form.querySelector('[name="company"]');
    return hp && hp.value.trim().length > 0;
  }

  function tooFast(form) {
    var loaded = form.querySelector('[name="form_loaded_at"]');
    if (!loaded) return false;
    var minMs = cfg.FORM_LOAD_MIN_MS || 3000;
    var started = parseInt(loaded.value, 10);
    if (Number.isNaN(started)) return false;
    return Date.now() - started < minMs;
  }

  function submitLive(form, data) {
    var endpoint = cfg.WEB3FORMS_ENDPOINT || "https://api.web3forms.com/submit";
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    }).then(function (res) {
      if (!res.ok) throw new Error("Network");
      return res.json();
    });
  }

  function wireForm(wrapper) {
    var mount = wrapper.querySelector("[data-ask-form-mount]");
    if (!mount) return;

    var loadedAt = String(Date.now());
    var formId = uniqueId();
    mount.innerHTML = buildFormMarkup(formId, loadedAt);
    var form = mount.querySelector("form");
    var sourceInput = form.querySelector('[name="source_page"]');
    if (sourceInput) sourceInput.value = window.location.href;

    var questionEl = form.querySelector('[name="question"]');
    var counter = form.querySelector(".char-counter");
    questionEl.addEventListener("input", function () {
      var len = questionEl.value.length;
      if (len >= COUNTER_THRESHOLD) {
        counter.classList.add("is-visible");
        counter.textContent = len + " / " + MAX_QUESTION + " characters";
      } else {
        counter.classList.remove("is-visible");
        counter.textContent = "";
      }
    });

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!validate(form)) return;

      if (honeypotTripped(form) || tooFast(form)) {
        showSuccess(
          wrapper,
          form.querySelector('[name="first_name"]').value,
          isPreviewMode()
        );
        return;
      }

      var anon = form.querySelector('[name="anonymous"]').checked;
      var payload = {
        access_key: cfg.WEB3FORMS_ACCESS_KEY,
        first_name: firstWord(form.querySelector('[name="first_name"]').value),
        state: form.querySelector('[name="state"]').value,
        question: form.querySelector('[name="question"]').value.trim(),
        keep_anonymous: anon ? "yes" : "no",
        source_page: form.querySelector('[name="source_page"]').value,
        subject: "Ask Spiro question",
      };

      var submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      if (isPreviewMode()) {
        showSuccess(wrapper, payload.first_name, true);
        return;
      }

      submitLive(form, payload)
        .then(function (body) {
          if (body && body.success) {
            showSuccess(wrapper, payload.first_name, false);
          } else {
            throw new Error("Failed");
          }
        })
        .catch(function () {
          submitBtn.disabled = false;
          var summary = form.querySelector(".form-errors");
          summary.textContent =
            "Sorry, that didn't send. Please try again in a minute.";
        });
    });
  }

  function initCard(card) {
    var prompt = card.getAttribute("data-prompt");
    if (prompt) {
      var promptEl = card.querySelector(".prompt");
      if (promptEl) promptEl.textContent = prompt;
    }
    wireForm(card);
  }

  function init() {
    var style = document.createElement("style");
    style.textContent = ".sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}";
    document.head.appendChild(style);

    var cards = document.querySelectorAll("[data-ask-spiro]");
    for (var i = 0; i < cards.length; i += 1) {
      initCard(cards[i]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();