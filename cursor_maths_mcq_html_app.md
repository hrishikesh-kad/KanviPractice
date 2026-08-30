# Maths MCQ HTML app
_Exported on 8/30/2026 at 14:53:03 GMT+5:30 from Cursor (3.18.9)_

---

**User**

I have added mcq.txt similar to same pattern create this and two new mcq for practice. The extract I have provided you is of Microsoft form. Create HTML app for this to make it more interactive for my 4th standard girl. It should show result at the end and also store result in local stoarge. This is for one cha[pter in maths  Money - Conversions - 2
I would be providing similar extact in futureand need for different subjects and chapters in every subject

---

**Cursor**

I'll look at your existing MCQ pattern and the new `mcq.txt` extract so we can build an interactive practice app that also scales for future subjects and chapters.

The workspace only has the Microsoft Form extract. I’ll turn it into a kid-friendly quiz app with two extra practice questions, a reusable subject/chapter layout, and scores saved in localStorage.

Kanvi can open **`index.html`** and practise **Maths → Money — Conversions 2**. It is a Class 4–style quiz: one question at a time, a result screen at the end, and scores kept on this computer in **local storage**.

**This chapter has 12 questions:** the 10 from your Microsoft Form extract, plus 2 extra practice items (hairband 375 paise → ₹3.75, chocolate ₹6.25 → 625 p). After she finishes she gets a score, stars, an answer review, and a short history. Best score for the chapter is shown on the Maths list (verified as **12/12** after a full run).

The Form extract had pictures (ball, bat, shop items, notes) but no prices in the text, so those are drawn in the app with prices that match the options:

- Ball **₹75.80** → 7580 p  
- Bat **₹45** → 4500 p  
- Granny’s 1000 p = ₹10 → only **B Pencils ₹8**  
- 5000 p = **₹50** note **C**

If your original pictures used different prices, tell me and I’ll match them.

**For the next subject/chapter:** paste another Form extract. The app is split so we only add a quiz file, list it in `js/catalog.js`, and add a `<script>` in `index.html`. `js/quizzes/_template.js` is the copy-paste shape for that.

---

**User**

Similar to sheet i have provided create two more quizze on same chapter

---

**Cursor**

I’ll match the existing Money–Conversions sheet and add two more quizzes on that same chapter, then wire them into the Maths list.

I’ll add two more sheets in the same 10-question pattern, group them under Money — Conversions 2, and update the app so Kanvi can pick Sheet 1, 2, or 3.

---

**User**

Give me prompt to give it to antigravity

