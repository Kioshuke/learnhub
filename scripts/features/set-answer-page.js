import { supabase } from "../core/supabase-config.js";
import { esc } from "./quiz-render.js";
import { renderTestDetail } from "./attempt-review-renderer.js";
import { flattenTestQuestions, missingTestAnswers, questionHasMissingAnswer } from "./test-answer-utils.js";

const token = new URLSearchParams(location.search).get("token") || "";
const contentRoot = document.getElementById("answerRoot");
let actions = null;
let status = null;
let editButton = null;
let saveButton = null;
let test = null;
let content = null;
let editing = false;
let used = false;

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + " quá thời gian chờ")), ms); })
  ]).finally(() => clearTimeout(timer));
}

function state(message, error = false) {
  contentRoot.innerHTML = `<div class="answer-state${error ? " error" : ""}">${esc(message)}</div>`;
}
function enableInlineAnswerEditing() {
  const records = flattenTestQuestions(content);
  records.forEach(({ question: q }, index) => {
    const card = contentRoot.querySelector(`#card-${index}`);
    if (!card) return;
    const type = q.type || "multiple";
    if (type === "multiple") {
      (q.answers || []).forEach((_answer, ai) => {
        const label = card.querySelector(`#label-${index}-${ai}`);
        const radio = label && label.querySelector("input[type=radio]");
        if (!label || !radio) return;
        radio.disabled = false;
        label.classList.add("answer-editable");
        label.dataset.answerKind = "choice";
        label.dataset.answerQuestion = String(index);
        label.dataset.answerSub = "";
        label.dataset.answerValue = String(ai);
      });
    } else if (type === "true_false") {
      (q.subQuestions || []).forEach((sub, si) => {
        const row = card.querySelectorAll(".tf-row")[si];
        if (!row) return;
        row.querySelectorAll(".tf-options label").forEach((label) => {
          const radio = label.querySelector("input[type=radio]");
          if (!radio) return;
          radio.disabled = false;
          label.classList.add("answer-editable");
          label.dataset.answerKind = "tf";
          label.dataset.answerQuestion = String(index);
          label.dataset.answerSub = String(si);
          label.dataset.answerValue = radio.value;
        });
      });
    } else if (type === "passage") {
      (q.subQuestions || []).forEach((sub, si) => {
        (sub.answers || []).forEach((_answer, ai) => {
          const label = card.querySelector(`#label-${index}-${si}-${ai}`);
          const radio = label && label.querySelector("input[type=radio]");
          if (!label || !radio) return;
          radio.disabled = false;
          label.classList.add("answer-editable");
          label.dataset.answerKind = "choice";
          label.dataset.answerQuestion = String(index);
          label.dataset.answerSub = String(si);
          label.dataset.answerValue = String(ai);
        });
      });
    } else if (type === "cloze") {
      (q.blanks || []).forEach((answer, bi) => {
        const input = card.querySelector(`.cloze-input[data-blank="${bi}"]`);
        if (!input) return;
        input.disabled = false;
        input.value = String(answer == null ? "" : answer);
        input.classList.add("answer-text-input");
        input.dataset.kind = "blank";
        input.dataset.q = String(index);
        input.dataset.sub = String(bi);
        input.placeholder = "Đáp án";
      });
    } else if (type === "short_answer") {
      const input = card.querySelector("textarea.short-input.writing-input");
      if (!input) return;
      input.disabled = false;
      input.value = String(q.correctAnswer || "");
      input.classList.add("answer-text-input");
      input.dataset.kind = "short";
      input.dataset.q = String(index);
      input.placeholder = "Nhập đáp án chuẩn";
    }
  });
}
function render() {
  contentRoot.innerHTML = renderTestDetail({
    name: test.name,
    subject: test.subject,
    description: test.description,
    content,
    score: test.score,
    minutes: test.minutes,
    show_answers: "none"
  });
  // The shared preview renderer marks true/false answers even when reveal is disabled.
  // Clear those marks here; assignment mode adds them back from the current content.
  contentRoot.querySelectorAll(".tf-options label.selected").forEach((label) => {
    label.classList.remove("selected");
    const radio = label.querySelector('input[type="radio"]');
    if (radio) radio.checked = false;
  });
  contentRoot.querySelector(".at-notice")?.remove();
  const summary = contentRoot.querySelector(".review-summary-card");
  if (summary) {
    summary.insertAdjacentHTML("afterend", `<div class="answer-actions" id="answerActions">
      <span class="answer-status" id="answerStatus"></span>
      <div class="answer-toolbar">
      <button class="btn" type="button" id="editAnswers"><i class="fa-solid fa-pen"></i> Chỉnh sửa</button>
      <button class="btn btn-primary" type="button" id="saveAnswers"><i class="fa-solid fa-floppy-disk"></i> Lưu (1 lần)</button>
      </div>
    </div>`);
  }
  actions = contentRoot.querySelector("#answerActions");
  status = contentRoot.querySelector("#answerStatus");
  editButton = contentRoot.querySelector("#editAnswers");
  saveButton = contentRoot.querySelector("#saveAnswers");
  if (status) {
    status.textContent = used ? "Đáp án đã lưu. Đề chuyển sang Hoàn thành; link này đã hết hiệu lực."
      : (editing ? "Chọn trực tiếp đáp án trong câu hỏi hoặc nhập vào ô trả lời." : "Xem đề trước khi cài đáp án.");
    if (used) status.style.color = "#15803d";
  }
  if (editButton) editButton.hidden = editing || used;
  if (saveButton) saveButton.hidden = !editing || used;
  document.body.classList.toggle("answer-editing", editing && !used);
  if (editing) enableInlineAnswerEditing();
  syncNavMarkers();
  syncQuestionPreview();
  syncSaveButton();
}
function questionAt(index) { return flattenTestQuestions(content)[index]?.question; }
function markPreviewChoice(label) {
  if (!label) return;
  label.classList.add("answer-key-current");
  label.classList.add("selected");
  const radio = label.querySelector('input[type="radio"]');
  if (radio) radio.checked = true;
  if (!label.querySelector(".answer-key-badge")) {
    const badge = document.createElement("span");
    badge.className = "answer-key-badge";
    badge.innerHTML = '<i class="fa-solid fa-check"></i> Đáp án đúng';
    label.appendChild(badge);
  }
}
function syncQuestionPreview() {
  if (!editing) return;
  const records = flattenTestQuestions(content);
  records.forEach(({ question: q }, index) => {
    const card = contentRoot.querySelector(`#card-${index}`);
    if (!card) return;
    card.querySelectorAll(".answer-key-current").forEach((node) => node.classList.remove("answer-key-current", "selected"));
    card.querySelectorAll(".answer-key-badge,.answer-key-inline").forEach((node) => node.remove());
    const type = q.type || "multiple";
    if (type === "multiple" && q.correct != null && String(q.correct).trim() !== "") {
      markPreviewChoice(card.querySelector(`#label-${index}-${Number(q.correct)}`));
    } else if (type === "passage") {
      (q.subQuestions || []).forEach((sub, si) => {
        if (sub.correct == null || String(sub.correct).trim() === "") return;
        markPreviewChoice(card.querySelector(`#label-${index}-${si}-${Number(sub.correct)}`));
      });
    } else if (type === "true_false") {
      (q.subQuestions || []).forEach((sub, si) => {
        if (sub.correct !== 0 && sub.correct !== 1) return;
        const rows = card.querySelectorAll(".tf-row");
        const label = rows[si]?.querySelector(`input[value="${sub.correct}"]`)?.closest("label");
        markPreviewChoice(label);
      });
    } else if (type === "cloze") {
      (q.blanks || []).forEach((answer, bi) => {
        if (!String(answer == null ? "" : answer).trim()) return;
        const input = card.querySelector(`.cloze-input[data-blank="${bi}"]`);
        if (!input) return;
        input.value = String(answer);
        input.classList.add("answer-key-current");
        const badge = document.createElement("span");
        badge.className = "answer-key-inline";
        badge.innerHTML = '<i class="fa-solid fa-check"></i> Đúng';
        input.insertAdjacentElement("afterend", badge);
      });
    } else if (type === "short_answer") {
      const input = card.querySelector("textarea.short-input.writing-input");
      if (input) input.value = String(q.correctAnswer || "");
    }
  });
}
function syncSaveButton() {
  if (!saveButton) return;
  const complete = !missingTestAnswers(content);
  flattenTestQuestions(content).forEach(({ question }, index) => {
    const card = contentRoot.querySelector(`#card-${index}`);
    if (card) card.classList.toggle("answer-key-question-complete", editing && !used && !questionHasMissingAnswer(question));
  });
  saveButton.disabled = !editing || used || !complete;
  saveButton.title = complete ? "Lưu đáp án một lần" : "Điền đủ đáp án cho tất cả câu hỏi trước khi lưu";
  if (status && editing && !used) {
    status.textContent = complete
      ? "Đã điền đủ đáp án. Bạn có thể lưu một lần."
      : "Hãy điền đủ đáp án cho tất cả câu hỏi để bật nút lưu.";
    status.style.color = complete ? "#15803d" : "";
  }
}
function syncNavMarkers() {
  flattenTestQuestions(content).forEach(({ question }, index) => {
    const item = document.getElementById(`nav-${index}`);
    if (!item) return;
    const complete = !questionHasMissingAnswer(question);
    item.classList.toggle("answer-key-set", complete);
    if (complete && (question.type || "multiple") === "multiple") {
      item.dataset.answerLetter = String.fromCharCode(65 + Number(question.correct));
    } else {
      delete item.dataset.answerLetter;
    }
    item.title = complete ? "Đã cài đáp án" : "Chưa cài đủ đáp án";
    item.setAttribute("aria-label", `Câu ${index + 1}: ${complete ? "đã cài đáp án" : "chưa cài đủ đáp án"}`);
  });
}

contentRoot.addEventListener("click", (event) => {
  const edit = event.target.closest("#editAnswers");
  if (edit && !used) { editing = true; render(); return; }
  const save = event.target.closest("#saveAnswers");
  if (save && editing && !used) { saveAnswers(); return; }
  if (event.target.closest("#attempt-back")) { history.length > 1 ? history.back() : (location.href = "/"); return; }
  const answerLabel = event.target.closest(".answer-editable");
  if (!answerLabel || !editing || used) return;
  event.preventDefault();
  const q = questionAt(Number(answerLabel.dataset.answerQuestion));
  const sub = answerLabel.dataset.answerSub === "" ? null : Number(answerLabel.dataset.answerSub);
  const value = Number(answerLabel.dataset.answerValue);
  const radio = answerLabel.querySelector("input[type=radio]");
  if (radio) radio.checked = true;
  if (answerLabel.dataset.answerKind === "choice") {
    if (sub == null) q.correct = value;
    else q.subQuestions[sub].correct = value;
  } else if (answerLabel.dataset.answerKind === "tf") {
    q.subQuestions[sub].correct = value;
  }
  syncNavMarkers();
  syncQuestionPreview();
  syncSaveButton();
});
window.scrollToQuestion = (index) => {
  const card = document.getElementById(`card-${index}`);
  if (!card) return;
  const stickyActions = contentRoot.querySelector("#answerActions");
  const offset = (stickyActions?.getBoundingClientRect().height || 0) + 14;
  const top = card.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: "smooth" });
  const sidebar = document.getElementById("sidebarNav");
  const isMobileTocOpen = window.innerWidth <= 1024 && sidebar && sidebar.classList.contains("is-open");
  if (isMobileTocOpen) window.toggleSidebar();
};
window.toggleSidebar = () => {
  const sidebar = document.getElementById("sidebarNav");
  const overlay = document.getElementById("sidebarOverlay");
  if (!sidebar || !overlay) return;
  const visible = sidebar.classList.contains("is-open");
  sidebar.classList.toggle("is-open", !visible);
  overlay.style.display = visible ? "none" : "flex";
  document.body.classList.toggle("toc-open", window.innerWidth <= 1024 && !visible);
};

contentRoot.addEventListener("input", (event) => {
  const input = event.target;
  if (!editing || !input.matches(".answer-text-input")) return;
  const q = questionAt(Number(input.dataset.q));
  const sub = Number(input.dataset.sub || 0);
  if (input.dataset.kind === "short") q.correctAnswer = input.value;
  else q.blanks[sub] = input.value;
  syncNavMarkers();
  syncQuestionPreview();
  syncSaveButton();
});
async function saveAnswers() {
  if (!editing || used) return;
  if (missingTestAnswers(content)) {
    status.textContent = "Còn đáp án trống hoặc chưa hợp lệ. Hãy điền đủ trước khi lưu.";
    status.style.color = "#b91c1c";
    return;
  }
  saveButton.disabled = true;
  saveButton.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Đang lưu...';
  try {
    const { data, error } = await supabase.rpc("submit_test_answer_key", { p_token: token, p_content: content });
    if (error) throw error;
    if (!data || data.ok !== true) {
      const message = data?.error === "structure_changed" ? "Cấu trúc đề không khớp. Link không được sử dụng; liên hệ giáo viên."
        : data?.error === "answers_missing" ? "Còn đáp án chưa hợp lệ."
        : data?.error === "payload_too_large" ? "Nội dung đáp án vượt giới hạn cho phép. Hãy rút gọn đáp án rồi lưu lại."
        : "Link đã dùng hoặc không hợp lệ, liên hệ GV.";
      throw new Error(message);
    }
    used = true;
    editing = false;
    render();
    editButton.hidden = true;
    saveButton.hidden = true;
    status.textContent = "Đáp án đã lưu. Đề chuyển sang Hoàn thành; link này đã hết hiệu lực.";
    status.style.color = "#15803d";
  } catch (error) {
    status.textContent = error.message || "Không lưu được đáp án. Vui lòng thử lại.";
    status.style.color = "#b91c1c";
    saveButton.disabled = false;
    saveButton.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu đáp án (1 lần)';
  }
}

async function load() {
  if (!token) { state("Link đã dùng hoặc không hợp lệ, liên hệ GV.", true); return; }
  try {
    const { data, error } = await withTimeout(
      supabase.rpc("get_test_for_answer_key", { p_token: token }), 12000, "Tải đề"
    );
    if (error) throw error;
    if (!data || data.ok !== true || !Array.isArray(data.content)) {
      state("Link đã dùng hoặc không hợp lệ, liên hệ GV.", true); return;
    }
    test = data;
    content = JSON.parse(JSON.stringify(data.content));
    document.title = `${data.name || "Đề kiểm tra"} - Cài đặt đáp án`;
    render();
  } catch (error) {
    console.error("Không tải được đề gán đáp án:", error);
    state(error?.message || "Không tải được đề. Hãy kiểm tra kết nối hoặc liên hệ giáo viên.", true);
  }
}
load();
