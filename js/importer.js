/**
 * Microsoft Form Extract Parser & Quiz Importer
 * Enables parents to easily paste raw text extracts from Microsoft Forms
 * and generate instant interactive quizzes saved in localStorage with export capability.
 */
(function () {
  const STORAGE_CUSTOM_KEY = "kanvi-custom-quizzes-v1";

  function getCustomQuizzes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_CUSTOM_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveCustomQuizzes(quizzes) {
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(quizzes));
  }

  function parseMicrosoftForm(rawText) {
    if (!rawText || !rawText.trim()) return null;

    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 3) return null;

    let title = "Custom Quiz";
    let startIndex = 0;

    // Detect if first line is title
    if (!/^\d+$/.test(lines[0])) {
      title = lines[0];
      startIndex = 1;
      // Skip greeting lines if present
      if (startIndex < lines.length && /Hi,|submit this form|owner will see/i.test(lines[startIndex])) {
        startIndex += 1;
      }
    }

    const questions = [];
    let currentQ = null;
    let state = "looking_for_q"; // 'looking_for_q', 'collecting_prompt', 'collecting_options'

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];

      // Check if line is a question number like '1', '2', '3.' or 'Q1'
      const qNumMatch = line.match(/^Q?(\d+)[\.\)]?$/i);
      if (qNumMatch) {
        if (currentQ && currentQ.options.length >= 2) {
          questions.push(currentQ);
        }
        currentQ = {
          id: parseInt(qNumMatch[1], 10) || questions.length + 1,
          prompt: "",
          options: [],
          answer: 0,
          explain: "Review the question and concept carefully.",
        };
        state = "collecting_prompt";
        continue;
      }

      // Check if line is points marker like '(1 Point)', '(1 pt)', etc.
      if (/\(\s*\d+\s*(points?|pts?)\s*\)/i.test(line)) {
        state = "collecting_options";
        continue;
      }

      if (state === "collecting_prompt") {
        if (currentQ) {
          currentQ.prompt = currentQ.prompt ? currentQ.prompt + " " + line : line;
        }
      } else if (state === "collecting_options") {
        if (currentQ) {
          // If we hit another question number directly without clean split
          if (/^Q?\d+[\.\)]?$/i.test(line)) {
            if (currentQ.options.length >= 2) {
              questions.push(currentQ);
            }
            currentQ = {
              id: parseInt(line.replace(/\D/g, ""), 10) || questions.length + 1,
              prompt: "",
              options: [],
              answer: 0,
              explain: "Review the question and concept carefully.",
            };
            state = "collecting_prompt";
          } else {
            currentQ.options.push(line);
          }
        }
      }
    }

    if (currentQ && currentQ.options.length >= 2) {
      questions.push(currentQ);
    }

    return {
      title,
      questions,
    };
  }

  function slugify(text) {
    return String(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function generateQuizCode(quizObj) {
    const code = `// Quiz file generated for Kanvi Practice App
window.KANVI_QUIZ_DATA = window.KANVI_QUIZ_DATA || {};

window.KANVI_QUIZ_DATA["${quizObj.id}"] = ${JSON.stringify(quizObj, null, 2)};
`;
    return code;
  }

  function downloadQuizFile(quizObj) {
    const code = generateQuizCode(quizObj);
    const blob = new Blob([code], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${quizObj.id}.js`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.KANVI_IMPORTER = {
    parseMicrosoftForm,
    getCustomQuizzes,
    saveCustomQuizzes,
    slugify,
    generateQuizCode,
    downloadQuizFile,
  };
})();
