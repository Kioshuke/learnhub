export function flattenTestQuestions(content) {
  const out = [];
  (Array.isArray(content) ? content : []).forEach((section, sectionIndex) => {
    (Array.isArray(section && section.questions) ? section.questions : []).forEach((question, questionIndex) => {
      out.push({ sectionIndex, questionIndex, question });
    });
  });
  return out;
}

function validChoice(correct, answers) {
  return correct != null && String(correct).trim() !== "" && Number.isInteger(Number(correct))
    && Number(correct) >= 0 && Number(correct) < (Array.isArray(answers) ? answers.length : 0);
}

export function questionHasMissingAnswer(q) {
  if (!q || typeof q !== "object") return true;
  const type = q.type || "multiple";
  if (type === "multiple") return !validChoice(q.correct, q.answers);
  if (type === "true_false") return !Array.isArray(q.subQuestions) || !q.subQuestions.length
    || q.subQuestions.some((sub) => sub.correct !== 0 && sub.correct !== 1);
  if (type === "passage") return !Array.isArray(q.subQuestions) || !q.subQuestions.length
    || q.subQuestions.some((sub) => !validChoice(sub && sub.correct, sub && sub.answers));
  if (type === "short_answer") return !String(q.correctAnswer == null ? "" : q.correctAnswer).trim();
  if (type === "cloze") return !Array.isArray(q.blanks) || !q.blanks.length
    || q.blanks.some((answer) => !String(answer == null ? "" : answer).trim());
  return false;
}

export function missingTestAnswers(content) {
  return flattenTestQuestions(content).some(({ question }) => questionHasMissingAnswer(question));
}
