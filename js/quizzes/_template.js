/**
 * Quiz Template for Kanvi's Practice App
 *
 * How to add a new quiz:
 * Option A (Easiest): Use the "➕ Import MS Form" button directly inside the app to paste raw text.
 * Option B (Manual):
 * 1. Copy this file and rename it (e.g. `science-matter-1.js`).
 * 2. Update the quiz `id`, `subject`, `chapterId`, `chapter`, `title`, and `questions`.
 * 3. Add the `<script src="js/quizzes/your-file.js"></script>` in `index.html`.
 * 4. Register it under the appropriate subject and chapter in `js/catalog.js`.
 */

window.KANVI_QUIZ_DATA = window.KANVI_QUIZ_DATA || {};

window.KANVI_QUIZ_DATA["subject-chapter-id"] = {
  id: "subject-chapter-id",
  subject: "maths", // "maths" | "science" | "english" | or custom
  chapterId: "chapter-slug",
  chapter: "Chapter Name",
  title: "Chapter Name · Sheet 1",
  greeting: "Hi Kanvi! Let's practise this chapter!",
  tip: "Remember key rules and take your time.",
  questions: [
    {
      id: 1,
      prompt: "What is 100 paise equal to in rupees?",
      visual: { type: "coin", value: "100 p" }, // optional visual: price-item, wallet, shop, notes, equation, fraction-bar, item-card-art
      options: ["₹1", "₹10", "₹100", "₹0.10"],
      answer: 0, // 0-based index of the correct option
      explain: "100 paise is equal to 1 Rupee (₹1).",
    },
  ],
};
