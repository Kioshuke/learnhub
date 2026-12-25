import { esc, renderQuizHtml } from "./quiz-render.js";

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
  });
}

function formatDurationMs(value) {
  const milliseconds = Number(value);
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "";
  const totalSeconds = Math.round(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}g ${minutes}p`;
  if (minutes > 0) return `${minutes}p ${seconds}s`;
  return `${seconds}s`;
}

function miniStat(label, value, color, background) {
  return `<div class="lh-stat p-2.5" style="background:${background};border-color:transparent"><div class="text-[10px] font-bold uppercase tracking-wider" style="color:${color}">${esc(label)}</div><div class="text-sm font-extrabold mt-0.5" style="color:${color}">${esc(value)}</div></div>`;
}

function countTestQuestions(sections) {
  const list = Array.isArray(sections) ? sections : [];
  return list.reduce((total, section) => total + (Array.isArray(section && section.questions) ? section.questions.length : 0), 0);
}

// [Xem chi tiết bài] — Dựng giao diện xem chi tiết 1 bài kiểm tra (không có kết quả nộp).
// Dùng cho giáo viên/Admin mở đề theo UUID (?de=t:<uuid>) để xem trước nội dung đề.
export function renderTestDetail(test = {}) {
  const subject = String((test && test.subject) || "");
  const name = String((test && test.name) || "Bài kiểm tra");
  const description = String((test && test.description) || "");
  const maxScore = Number((test && test.score) > 0 ? test.score : 10) || 10;
  const minutes = Math.max(0, Number((test && test.minutes) || 0) || 0);
  const sections = (Array.isArray(test && test.content) ? test.content : []).filter(Boolean);
  const showAnswers = String((test && test.show_answers) || "always");
  const canReveal = showAnswers !== "none";
  const rendered = renderQuizHtml(sections, { mode: "preview", canReveal });
  const questionCount = countTestQuestions(sections);
  const duration = minutes > 0 ? `${minutes} phút` : "Không giới hạn";

  return `<div class="review-content">
    <div class="main-layout">
      <div class="quiz-section review-question-column">
        <div class="lh-card review-summary-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center gap-3">
        <button id="attempt-back" type="button" class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors" style="padding:0" title="Quay lại"><i class="fas fa-arrow-left"></i></button>
        <div style="flex:1;min-width:0">
          <div class="review-title-row">
            <h3 class="text-base sm:text-lg font-extrabold truncate" style="color:var(--text)">${esc(name)}</h3>
            ${description ? `<span class="review-desc" title="${esc(description)}">${esc(description)}</span>` : ""}
          </div>
          <p class="text-xs font-semibold truncate" style="color:var(--text-sub)">${subject ? `${esc(subject)} · ` : ""}${questionCount} câu · ${duration}</p>
        </div>
      </div>
      <div class="review-stats-grid">
        ${miniStat("Số câu", String(questionCount), "#2563eb", "rgba(37,99,235,.08)")}
        ${miniStat("Thời gian", duration, "#8b5cf6", "rgba(139,92,246,.08)")}
        ${miniStat("Điểm tối đa", String(maxScore), "#f59e0b", "rgba(245,158,11,.1)")}
        ${miniStat("Đáp án", canReveal ? "Hiện" : "Ẩn", "#10b981", "rgba(16,185,129,.08)")}
      </div>
      ${canReveal ? "" : `<div class="at-notice"><i class="fas fa-lock"></i> Đề này đang ẩn đáp án chi tiết.</div>`}
        </div>
        <div class="quiz-locked" id="quiz-container">${rendered.html}</div>
      </div>
      <aside class="sidebar" id="sidebarNav">
        <div class="sidebar-header"><span>MỤC LỤC</span></div>
        <div class="nav-grid" id="navGrid">${rendered.navHtml}</div>
      </aside>
    </div>
  </div>
  <button class="mobile-nav-btn" onclick="toggleSidebar()"><i class="fa-solid fa-list"></i></button>
  <div id="sidebarOverlay" onclick="toggleSidebar()" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.7);z-index:2050"></div>`;
}

function normText(v) {
  return String(v == null ? "" : v)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normAnswer(v) {
  if (v && typeof v === "object") return normText(v.text ?? v.content ?? v.value ?? v.url ?? "");
  return normText(v);
}

function answerKey(answer) {
  const t = normAnswer(answer);
  const img = (typeof answer === "object" && answer && (answer.image || answer.img || answer.src)) ? String(answer.image || answer.img || answer.src).trim() : "";
  return img ? `${t}|img:${img}` : t;
}

function questionSignature(q) {
  if (!q || typeof q !== "object") return "";
  const type = q.type || "multiple";
  if (type === "multiple") {
    return ["mc", normText(q.question), normText(q.title), (Array.isArray(q.answers) ? q.answers.map(answerKey).join("||") : "")].join("::");
  }
  if (type === "true_false") {
    const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
    return ["tf", normText(q.question), normText(q.title), subs.map(s => normText(s && s.text)).join("||")].join("::");
  }
  if (type === "short_answer") {
    return ["sa", normText(q.question), normText(q.title)].join("::");
  }
  if (type === "passage") {
    const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
    return ["pg", normText(q.passage), normText(q.question), normText(q.title), subs.map(s => [normText(s && s.question), (Array.isArray(s && s.answers) ? s.answers.map(answerKey).join("|") : "")].join("~")).join("||")].join("::");
  }
  if (type === "cloze") {
    return ["cz", normText(q.question), normText(q.title), String(Array.isArray(q.blanks) ? q.blanks.length : 0)].join("::");
  }
  return [type, normText(q.question), normText(q.title)].join("::");
}

function looseQuestionSignature(q) {
  if (!q || typeof q !== "object") return "";
  const type = q.type || "multiple";
  if (type === "multiple") return ["mc", normText(q.question), normText(q.title)].join("::");
  if (type === "true_false") {
    const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
    return ["tf", normText(q.question), normText(q.title), String(subs.length)].join("::");
  }
  if (type === "short_answer") return ["sa", normText(q.question), normText(q.title)].join("::");
  if (type === "passage") {
    const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
    return ["pg", normText(q.passage), normText(q.question), normText(q.title), String(subs.length)].join("::");
  }
  if (type === "cloze") return ["cz", normText(q.question), normText(q.title)].join("::");
  return [type, normText(q.question), normText(q.title)].join("::");
}

function flattenQuestions(sections) {
  const out = [];
  (Array.isArray(sections) ? sections : []).forEach((section, si) => {
    (Array.isArray(section && section.questions) ? section.questions : []).forEach((q, qi) => {
      out.push({ section, si, q, qi, type: (q && q.type) || "multiple" });
    });
  });
  return out;
}

function findCorrectIndexByText(snapshotAnswers, dbAnswers, dbCorrect) {
  const dc = Number(dbCorrect);
  const dbAns = Array.isArray(dbAnswers) ? dbAnswers : [];
  const snapAns = Array.isArray(snapshotAnswers) ? snapshotAnswers : [];
  if (!Number.isInteger(dc) || dc < 0 || dc >= dbAns.length) return null;
  const target = answerKey(dbAns[dc]);
  if (!target) return dc < snapAns.length ? dc : null;
  const idx = snapAns.findIndex(a => answerKey(a) === target);
  if (idx >= 0) return idx;
  if (dc < snapAns.length && answerKey(snapAns[dc]) === target) return dc;
  return null;
}

function syncQuestionCorrect(snapshotQ, dbQ) {
  if (!snapshotQ || !dbQ) return;
  const type = snapshotQ.type || "multiple";
  if (type === "multiple") {
    const idx = findCorrectIndexByText(snapshotQ.answers, dbQ.answers, dbQ.correct);
    if (idx != null) snapshotQ.correct = idx;
    return;
  }
  if (type === "true_false") {
    const sSubs = Array.isArray(snapshotQ.subQuestions) ? snapshotQ.subQuestions : [];
    const dSubs = Array.isArray(dbQ.subQuestions) ? dbQ.subQuestions : [];
    sSubs.forEach((s, i) => {
      let d = dSubs[i];
      if (!d || normText(d.text) !== normText(s.text)) {
        d = dSubs.find(x => normText(x && x.text) === normText(s && s.text)) || d;
      }
      if (d && (d.correct === 0 || d.correct === 1 || d.correct === true || d.correct === false)) {
        s.correct = (d.correct === true || d.correct === 1) ? 1 : 0;
      }
    });
    return;
  }
  if (type === "short_answer") {
    if (dbQ.correctAnswer != null) snapshotQ.correctAnswer = dbQ.correctAnswer;
    return;
  }
  if (type === "passage") {
    const sSubs = Array.isArray(snapshotQ.subQuestions) ? snapshotQ.subQuestions : [];
    const dSubs = Array.isArray(dbQ.subQuestions) ? dbQ.subQuestions : [];
    sSubs.forEach((s, i) => {
      let d = dSubs[i];
      if (!d || normText(d.question) !== normText(s.question)) {
        d = dSubs.find(x => normText(x && x.question) === normText(s && s.question)) || d;
      }
      if (!d) return;
      const idx = findCorrectIndexByText(s.answers, d.answers, d.correct);
      if (idx != null) s.correct = idx;
    });
    return;
  }
  if (type === "cloze") {
    if (Array.isArray(dbQ.blanks)) snapshotQ.blanks = JSON.parse(JSON.stringify(dbQ.blanks));
  }
}

function scoreSnapshotSections(sections, maxScore = 10) {
  const flat = flattenQuestions(sections);
  const totalQuestions = flat.length;
  const basePerQuestion = totalQuestions > 0 ? (Number(maxScore || 10) / totalQuestions) : 0;
  let correctCount = 0;
  let rawScore = 0;

  flat.forEach(({ q }) => {
    const type = q.type || "multiple";
    let isCorrect = false;
    if (type === "multiple") {
      isCorrect = q.chosen != null && Number(q.chosen) === Number(q.correct);
      if (isCorrect) rawScore += basePerQuestion;
    } else if (type === "true_false") {
      const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
      const chosen = Array.isArray(q.chosen) ? q.chosen : [];
      let subCorrect = 0;
      subs.forEach((sub, i) => {
        if (chosen[i] != null && Number(chosen[i]) === Number(sub.correct)) {
          rawScore += (basePerQuestion / (subs.length || 1));
          subCorrect++;
        }
      });
      isCorrect = subs.length > 0 && subCorrect === subs.length;
    } else if (type === "short_answer") {
      const val = String(q.chosen == null ? "" : q.chosen).trim().toLowerCase();
      const expected = String(q.correctAnswer == null ? "" : q.correctAnswer).trim().toLowerCase();
      isCorrect = val !== "" && val === expected;
      if (isCorrect) rawScore += basePerQuestion;
    } else if (type === "passage") {
      const subs = Array.isArray(q.subQuestions) ? q.subQuestions : [];
      const chosen = Array.isArray(q.chosen) ? q.chosen : [];
      let subCorrect = 0;
      subs.forEach((sub, i) => {
        if (chosen[i] != null && Number(chosen[i]) === Number(sub.correct)) {
          rawScore += (basePerQuestion / (subs.length || 1));
          subCorrect++;
        }
      });
      isCorrect = subs.length > 0 && subCorrect === subs.length;
    } else if (type === "cloze") {
      const blanks = Array.isArray(q.blanks) ? q.blanks : [];
      const chosen = Array.isArray(q.chosen) ? q.chosen : [];
      let blankCorrect = 0;
      blanks.forEach((ans, i) => {
        const val = String(chosen[i] == null ? "" : chosen[i]).trim().toLowerCase();
        const expected = String(ans == null ? "" : ans).trim().toLowerCase();
        if (val !== "" && val === expected) {
          rawScore += (basePerQuestion / (blanks.length || 1));
          blankCorrect++;
        }
      });
      isCorrect = blanks.length > 0 && blankCorrect === blanks.length;
    }
    q.isCorrect = !!isCorrect;
    if (isCorrect) correctCount++;
  });

  const score = Number(((rawScore / (Number(maxScore || 10) || 10)) * 10).toFixed(1));
  return { score, rawScore: Number(rawScore.toFixed(2)), correctCount, totalQuestions };
}

export function syncAttemptWithCurrentTest(attempt, testData) {
  if (!attempt || !testData) return { attempt, changed: false };
  const paper = (attempt.paper && typeof attempt.paper === "object") ? JSON.parse(JSON.stringify(attempt.paper)) : null;
  if (!paper || !Array.isArray(paper.sections)) return { attempt, changed: false };

  const dbSections = Array.isArray(testData.content) ? testData.content : [];
  const snapFlat = flattenQuestions(paper.sections);
  const dbFlat = flattenQuestions(dbSections);

  const bySig = new Map();
  const byLoose = new Map();
  dbFlat.forEach(item => {
    const sig = questionSignature(item.q);
    const loose = looseQuestionSignature(item.q);
    if (sig && !bySig.has(sig)) bySig.set(sig, item.q);
    if (loose) {
      if (!byLoose.has(loose)) byLoose.set(loose, []);
      byLoose.get(loose).push(item.q);
    }
  });

  const used = new Set();
  const sameStructure = snapFlat.length === dbFlat.length && snapFlat.every((s, i) => s.type === dbFlat[i].type);
  snapFlat.forEach((s, i) => {
    let dbQ = null;
    const sig = questionSignature(s.q);
    if (sig && bySig.has(sig)) dbQ = bySig.get(sig);
    if (!dbQ && sameStructure) dbQ = dbFlat[i].q;
    if (!dbQ) {
      const loose = looseQuestionSignature(s.q);
      const list = byLoose.get(loose) || [];
      dbQ = list.find(x => !used.has(x)) || list[0] || null;
    }
    if (dbQ) {
      used.add(dbQ);
      syncQuestionCorrect(s.q, dbQ);
      // Đồng bộ nội dung câu hỏi đã sửa (không thêm/xóa câu), giữ nguyên lựa chọn HS và thứ tự snapshot.
      const sameShape = sameStructure || looseQuestionSignature(s.q) === looseQuestionSignature(dbQ);
      if (sameShape) {
        if (dbQ.question != null) s.q.question = dbQ.question;
        if (dbQ.title != null) s.q.title = dbQ.title;
        if (dbQ.image != null) s.q.image = dbQ.image;
        if (dbQ.explanation != null) s.q.explanation = dbQ.explanation;
        if (s.type === "passage") {
          if (dbQ.passage != null) s.q.passage = dbQ.passage;
          const sSubs = Array.isArray(s.q.subQuestions) ? s.q.subQuestions : [];
          const dSubs = Array.isArray(dbQ.subQuestions) ? dbQ.subQuestions : [];
          sSubs.forEach((ss, j) => {
            let dd = dSubs[j];
            if (!dd || normText(dd.question) !== normText(ss.question)) dd = dSubs.find(x => normText(x && x.question) === normText(ss && ss.question)) || dd;
            if (dd && dd.question != null) ss.question = dd.question;
          });
        }
        if (s.type === "true_false") {
          const sSubs = Array.isArray(s.q.subQuestions) ? s.q.subQuestions : [];
          const dSubs = Array.isArray(dbQ.subQuestions) ? dbQ.subQuestions : [];
          sSubs.forEach((ss, j) => {
            let dd = dSubs[j];
            if (!dd || normText(dd.text) !== normText(ss && ss.text)) dd = dSubs.find(x => normText(x && x.text) === normText(ss && ss.text)) || dd;
            if (dd && dd.text != null) ss.text = dd.text;
          });
        }
        if (s.type === "cloze" && dbQ.question != null) s.q.question = dbQ.question;
      }
    }
  });

  const maxScore = (testData.score != null && Number(testData.score) > 0) ? Number(testData.score) : (paper.meta && paper.meta.maxScore) || 10;
  const rescored = scoreSnapshotSections(paper.sections, maxScore);

  const prevResult = paper.result || {};
  const prevScore = Number(prevResult.score != null ? prevResult.score : attempt.score || 0);
  const prevCorrect = Number(prevResult.correctCount != null ? prevResult.correctCount : attempt.correct_count || 0);
  const changed = (Number(prevScore) !== Number(rescored.score))
    || (Number(prevCorrect) !== Number(rescored.correctCount))
    || (String((paper.meta || {}).showAnswers || "always") !== String(testData.show_answers || "always"))
    || (String((paper.meta || {}).showScore || "always") !== String(testData.show_score || "always"))
    || (Number((paper.meta || {}).maxScore || 10) !== Number(maxScore));

  paper.meta = {
    ...(paper.meta || {}),
    testId: String(testData.de || (paper.meta && paper.meta.testId) || attempt.test_id || ""),
    subject: testData.subject || (paper.meta && paper.meta.subject) || attempt.subject || "",
    name: testData.name || (paper.meta && paper.meta.name) || attempt.test_name || "",
    description: testData.description != null ? String(testData.description) : String((paper.meta && paper.meta.description) || ""),
    maxScore: maxScore,
    showAnswers: String(testData.show_answers || "always"),
    showScore: String(testData.show_score || "always")
  };
  paper.result = {
    ...(paper.result || {}),
    score: rescored.score,
    rawScore: rescored.rawScore,
    correctCount: rescored.correctCount,
    totalQuestions: rescored.totalQuestions
  };

  const nextAttempt = {
    ...attempt,
    subject: paper.meta.subject,
    test_name: paper.meta.name,
    score: rescored.score,
    raw_score: rescored.rawScore,
    max_score: maxScore,
    correct_count: rescored.correctCount,
    total_questions: rescored.totalQuestions,
    paper
  };

  return { attempt: nextAttempt, changed, updatePayload: {
    score: rescored.score,
    rawScore: rescored.rawScore,
    maxScore: maxScore,
    correctCount: rescored.correctCount,
    totalQuestions: rescored.totalQuestions,
    paper
  }};
}

export function renderAttemptDetail(attempt, studentName = "") {
  const paper = (attempt && attempt.paper) || {};
  const meta = paper.meta || {};
  const result = paper.result || {};
  const sections = Array.isArray(paper.sections) ? paper.sections : [];
  const showAnswers = String(meta.showAnswers || "always").toLowerCase();
  const showScore = String(meta.showScore || "always").toLowerCase();
  const scoreHidden = showScore === "none";
  const score = Number(result.score != null ? result.score : (attempt.score || 0));
  // Nếu không cho xem điểm thì cũng không lộ đáp án đúng/đúng-sai.
  const canReveal = !scoreHidden && (showAnswers === "always" || (showAnswers === "perfect" && score >= 10));
  const duration = formatDurationMs(result.durationMs != null ? result.durationMs : attempt.duration_ms);
  const correct = result.correctCount != null ? result.correctCount : (attempt.correct_count ?? 0);
  const total = result.totalQuestions != null ? result.totalQuestions : (attempt.total_questions ?? 0);
  const autoSubmitted = result.autoSubmitted != null ? result.autoSubmitted : attempt.auto_submitted;
  const title = meta.name || attempt.test_name || "Bài kiểm tra";
  const subject = meta.subject || attempt.subject || "";
  const description = String(meta.description || attempt.description || "").trim();
  const maxScore = meta.maxScore != null ? meta.maxScore : (attempt.max_score ?? 10);
  const rendered = renderQuizHtml(sections, { mode: "review", canReveal });
  const scoreStyle = score >= 8
    ? { bg: "rgba(16,185,129,.14)", fg: "#059669" }
    : score >= 5
      ? { bg: "rgba(245,158,11,.16)", fg: "#d97706" }
      : { bg: "rgba(239,68,68,.12)", fg: "#dc2626" };
  const displayedScore = Number.isFinite(score) ? score.toFixed(2) : "0.00";
  const progress = scoreHidden
    ? `<span id="progressText" style="color:var(--primary);font-size:.9rem">Đã nộp bài</span>`
    : `<span id="progressText" style="color:var(--success);font-size:.9rem">${displayedScore} / 10</span>`;

  return `<div class="review-content">
    <div class="main-layout">
      <div class="quiz-section review-question-column">
        <div class="lh-card review-summary-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center gap-3">
        <button id="attempt-back" type="button" class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors" style="padding:0" title="Quay lại"><i class="fas fa-arrow-left"></i></button>
        <div style="flex:1;min-width:0">
          <div class="review-title-row">
            <h3 class="text-base sm:text-lg font-extrabold truncate" style="color:var(--text)">${esc(title)}</h3>
            ${description ? `<span class="review-desc" title="${esc(description)}">${esc(description)}</span>` : ""}
          </div>
          <p class="text-xs font-semibold truncate" style="color:var(--text-sub)">${esc(studentName)} · ${subject ? `${esc(subject)} · ` : ""}${formatDateTime(attempt.created_at)}</p>
        </div>
        ${scoreHidden ? "" : `<div class="attempt-score" style="background:${scoreStyle.bg};color:${scoreStyle.fg};min-width:56px;font-size:20px">${displayedScore}</div>`}
      </div>
      <div class="review-stats-grid">
        ${miniStat("Đúng", scoreHidden ? "Ẩn" : `${correct}/${total}`, "#2563eb", "rgba(37,99,235,.08)")}
        ${miniStat("Thời gian", duration || "—", "#8b5cf6", "rgba(139,92,246,.08)")}
        ${miniStat("Thang điểm", String(maxScore), "#f59e0b", "rgba(245,158,11,.1)")}
        ${miniStat("Trạng thái", autoSubmitted ? "Tự động nộp" : "Đã nộp", autoSubmitted ? "#ef4444" : "#10b981", autoSubmitted ? "rgba(239,68,68,.08)" : "rgba(16,185,129,.08)")}
      </div>
      ${canReveal ? "" : `<div class="at-notice"><i class="fas fa-lock"></i> Đề này không cho phép xem đáp án chi tiết${showAnswers === "perfect" ? " (chỉ mở khi đạt điểm tối đa)" : ""}.</div>`}
        </div>
        <div class="quiz-locked" id="quiz-container">${rendered.html}</div>
      </div>
      <aside class="sidebar" id="sidebarNav">
        <div class="sidebar-header"><span>MỤC LỤC</span>${progress}</div>
        <div class="nav-grid" id="navGrid">${rendered.navHtml}</div>
      </aside>
    </div>
  </div>
  <button class="mobile-nav-btn" onclick="toggleSidebar()"><i class="fa-solid fa-list"></i></button>
  <div id="sidebarOverlay" onclick="toggleSidebar()" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.7);z-index:2050"></div>`;
}

