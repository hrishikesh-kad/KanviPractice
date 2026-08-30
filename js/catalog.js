window.KANVI_APP = {
  studentName: "Kanvi",
  grade: "Class 4",
  subjects: [
    {
      id: "maths",
      name: "Maths",
      emoji: "🔢",
      color: "#4f86f7",
      description: "Numbers, money conversions, fractions, and time",
      chapters: [
        {
          id: "comprehensive-que-paper",
          title: "Comprehensive Question Paper",
          topic: "Bishop's School Term 1 Revision: Numbers, Operations, Decimals & Money",
          quizzes: [
            { quizId: "maths-comprehensive-1", label: "Paper 1 (School Worksheet · 28 Questions)" },
            { quizId: "maths-comprehensive-2", label: "Paper 2 (Practice Set A · 28 Questions)" },
            { quizId: "maths-comprehensive-3", label: "Paper 3 (Practice Set B · 28 Questions)" },
          ],
        },
        {
          id: "money-conversions-2",
          title: "Money — Conversions 2",
          topic: "Rupees and paise conversions",
          quizzes: [
            { quizId: "maths-money-conversions-2", label: "Sheet 1 (Original Form)" },
            { quizId: "maths-money-conversions-2b", label: "Sheet 2 (Practice)" },
            { quizId: "maths-money-conversions-2c", label: "Sheet 3 (Challenge)" },
          ],
        },
        {
          id: "fractions-intro",
          title: "Fractions — Introduction",
          topic: "Numerators, denominators & shaded shapes",
          quizzes: [
            { quizId: "maths-fractions-1", label: "Sheet 1 (Basics)" },
          ],
        },
        {
          id: "time-clocks",
          title: "Time & Clocks",
          topic: "Hours, minutes, AM/PM & word problems",
          quizzes: [
            { quizId: "maths-time-clocks-1", label: "Sheet 1 (Clocks & Time)" },
          ],
        },
      ],
    },
    {
      id: "science",
      name: "Science / EVS",
      emoji: "🔬",
      color: "#10b981",
      description: "Plants, animals, nature, and the human body",
      chapters: [
        {
          id: "living-things",
          title: "Living Things & Plants",
          topic: "Plant parts, photosynthesis & habitats",
          quizzes: [
            { quizId: "science-living-things-1", label: "Sheet 1 (Plants & Life)" },
          ],
        },
      ],
    },
    {
      id: "english",
      name: "English",
      emoji: "📚",
      color: "#8b5cf6",
      description: "Grammar, vocabulary, plurals, and comprehension",
      chapters: [
        {
          id: "grammar-parts-of-speech",
          title: "Grammar — Parts of Speech",
          topic: "Nouns, verbs, adjectives, and adverbs",
          quizzes: [
            { quizId: "english-grammar-1", label: "Sheet 1 (Parts of Speech)" },
          ],
        },
      ],
    },
  ],
};

window.KANVI_QUIZ_DATA = window.KANVI_QUIZ_DATA || {};

/**
 * Merges built-in catalog with custom quizzes stored in localStorage.
 */
window.getCompleteCatalog = function () {
  const baseSubjects = JSON.parse(JSON.stringify(window.KANVI_APP.subjects));
  const customQuizzes = (window.KANVI_IMPORTER && window.KANVI_IMPORTER.getCustomQuizzes()) || [];

  customQuizzes.forEach((q) => {
    // Register quiz data
    window.KANVI_QUIZ_DATA[q.id] = q;

    let subj = baseSubjects.find((s) => s.id === q.subject);
    if (!subj) {
      subj = {
        id: q.subject,
        name: q.subject.charAt(0).toUpperCase() + q.subject.slice(1),
        emoji: "📝",
        color: "#f59e0b",
        description: "Custom subject quizzes",
        chapters: [],
      };
      baseSubjects.push(subj);
    }

    let ch = subj.chapters.find((c) => c.id === q.chapterId);
    if (!ch) {
      ch = {
        id: q.chapterId,
        title: q.chapter,
        topic: "Custom imported chapter",
        quizzes: [],
      };
      subj.chapters.push(ch);
    }

    if (!ch.quizzes.some((item) => item.quizId === q.id)) {
      ch.quizzes.push({
        quizId: q.id,
        label: q.title || "Custom Sheet",
        isCustom: true,
      });
    }
  });

  return baseSubjects;
};
