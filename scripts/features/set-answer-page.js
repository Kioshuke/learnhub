import { supabase } from "../core/supabase-config.js";
import { renderQuizHtml, esc } from "./quiz-render.js";
import { flattenTestQuestions, missingTestAnswers } from "./test-answer-utils.js";

const token = new URLSearchParams(location.search).get("token") || "";
const contentRoot = document.getElementById("answerContent");
const actions = document.getElementById("answerActions");
const status = document.getElementById("answerStatus");
const editButton = document.getElementById("editAnswers");
const saveButton = document.getElementById("saveAnswers");
let test = null;
let content = null;
let editing = false;
let used = false;

function state(message, error = false) {
  contentRoot.innerHTML = `<div class="answer-state${error ? " error" : ""}">${esc(message)}</div>`;
  actions.hidden = true;
}
function answerLabel(value) {
  if (value == null) return "";
  const raw = typeof value === "object" ? (value.text ?? value.content ?? value.value ?? "") : value;
  const box = document.createElement("div");
  box.innerHTML = String(raw);
  return (box.textContent || "").trim() || "Đáp án hình ảnh";
}
function choiceEditor(questionIndex, label, answers, correct, subIndex = "") {
  const options = (Array.isArray(answers) ? answers : []).map((answer, i) =>
    `<button type="button" class="answer-choice${correct != null && String(correct).trim() !== "" && Number(correct) === i ? " is-correct" : ""}" data-kind="choice" data-q="${questionIndex}" data-sub="${subIndex}" data-value="${i}">${String.fromCharCode(65 + i)}. ${esc(answerLabel(answer) || `Lựa chọn ${i + 1}`)}</button>`
  ).join("");
  return `<div class="answer-sub-editor"><strong>${esc(label)}</strong><div class="answer-choice-list">${options || "Không có lựa chọn."}</div></div>`;
}
function buildEditor() {
  const records = flattenTestQuestions(content);
  records.forEach(({ question: q }, index) => {
    const card = contentRoot.querySelector(`#card-${index}`);
    if (!card) return;
    let html = '<div class="answer-editor"><h4>Đáp án đúng</h4>';
    const type = q.type || "multiple";
    if (type === "multiple") {
      html += choiceEditor(index, "Chọn đáp án đúng", q.answers, q.correct);
    } else if (type === "true_false") {
      (q.subQuestions || []).forEach((sub, si) => {
        html += `<div class="answer-sub-editor"><strong>${String.fromCharCode(97 + si)}. ${esc(sub.text || "Mệnh đề")}</strong><div class="answer-choice-list"><button type="button" class="answer-choice${sub.correct === 1 ? " is-correct" : ""}" data-kind="tf" data-q="${index}" data-sub="${si}" data-value="1">Đúng</button><button type="button" class="answer-choice${sub.correct === 0 ? " is-correct" : ""}" data-kind="tf" data-q="${index}" data-sub="${si}" data-value="0">Sai</button></div></div>`;
      });
    } else if (type === "passage") {
      (q.subQuestions || []).forEach((sub, si) => { html += choiceEditor(index, `Câu ${String.fromCharCode(97 + si)}`, sub.answers, sub.correct, si); });
    } else if (type === "cloze") {
      (q.blanks || []).forEach((answer, bi) => {
        html += `<div class="answer-sub-editor"><strong>Chỗ trống ${bi + 1}</strong><input class="answer-text-input" data-kind="blank" data-q="${index}" data-sub="${bi}" value="${esc(answer || "")}" placeholder="Nhập đáp án"></div>`;
      });
    } else if (type === "short_answer") {
      html += `<div class="answer-sub-editor"><strong>Đáp án mẫu</strong><input class="answer-text-input" data-kind="short" data-q="${index}" value="${esc(q.correctAnswer || "")}" placeholder="Nhập correctAnswer (bắt buộc)"></div>`;
    } else {
      html += '<p>Loại câu này không cần cài đáp án.</p>';
    }
    html += '<p class="answer-editor-note">Chỉ thay đổi đáp án; nội dung và thứ tự câu được khóa.</p></div>';
    card.insertAdjacentHTML("beforeend", html);
  });
}
function render() {
  const rendered = renderQuizHtml(content, { mode: "preview", canReveal: false });
  contentRoot.innerHTML = rendered.html;
  if (editing) buildEditor();
}
function questionAt(index) { return flattenTestQuestions(content)[index]?.question; }

contentRoot.addEventListener("click", (event) => {
  const button = event.target.closest(".answer-choice");
  if (!button || !editing || used) return;
  const q = questionAt(Number(button.dataset.q));
  const sub = button.dataset.sub === "" ? null : Number(button.dataset.sub);
  const value = Number(button.dataset.value);
  if (button.dataset.kind === "choice") {
    if (sub == null) q.correct = value;
    else q.subQuestions[sub].correct = value;
  } else if (button.dataset.kind === "tf") {
    q.subQuestions[sub].correct = value;
  }
  const group = button.parentElement;
  group.querySelectorAll(".answer-choice").forEach((item) => item.classList.toggle("is-correct", item === button));
});
contentRoot.addEventListener("input", (event) => {
  const input = event.target;
  if (!editing || !input.matches(".answer-text-input")) return;
  const q = questionAt(Number(input.dataset.q));
  const sub = Number(input.dataset.sub || 0);
  if (input.dataset.kind === "short") q.correctAnswer = input.value;
  else q.blanks[sub] = input.value;
});
editButton.addEventListener("click", () => {
  if (used) return;
  editing = true;
  editButton.hidden = true;
  saveButton.hidden = false;
  status.textContent = "Chọn đáp án đúng hoặc nhập đáp án còn thiếu, rồi lưu một lần.";
  render();
});
saveButton.addEventListener("click", async () => {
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
    status.textContent = "Đáp án đã lưu. Link này đã hết hiệu lực.";
    status.style.color = "#15803d";
  } catch (error) {
    status.textContent = error.message || "Không lưu được đáp án. Vui lòng thử lại.";
    status.style.color = "#b91c1c";
    saveButton.disabled = false;
    saveButton.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu đáp án (1 lần)';
  }
});

async function load() {
  if (!token) { state("Link đã dùng hoặc không hợp lệ, liên hệ GV.", true); return; }
  try {
    const { data, error } = await supabase.rpc("get_test_for_answer_key", { p_token: token });
    if (error) throw error;
    if (!data || data.ok !== true || !Array.isArray(data.content)) {
      state("Link đã dùng hoặc không hợp lệ, liên hệ GV.", true); return;
    }
    test = data;
    content = JSON.parse(JSON.stringify(data.content));
    document.title = `${data.name || "Đề kiểm tra"} - Cài đặt đáp án`;
    document.getElementById("answerTitle").textContent = data.name || "Cài đặt đáp án";
    document.getElementById("answerDescription").textContent = [data.subject, data.description].filter(Boolean).join(" · ") || "Xem đề và cài đáp án đúng.";
    status.textContent = "Xem đề trước khi cài đáp án.";
    actions.hidden = false;
    render();
  } catch (error) {
    console.error("Không tải được đề gán đáp án:", error);
    state("Không tải được đề. Hãy kiểm tra kết nối hoặc liên hệ giáo viên.", true);
  }
}
load();
