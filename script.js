// --- Data ---
const SUBJECTS = [
  { name: "Math", dailyGoal: 60 },
  { name: "Physics", dailyGoal: 60 },
  { name: "Chemistry", dailyGoal: 60 }
];

const QUOTES = [
  "It isn’t normal to know what we want… ~ Abraham Maslow",
  "If a window of opportunity appears, don’t pull down the shade. ~ Tom Peters",
  "Sometimes, magic is just someone spending more time on something than anyone else might reasonably expect. ~ Teller",
  "Success is the sum of small efforts, repeated day in and day out. ~ Robert Collier",
  "The secret of getting ahead is getting started. ~ Mark Twain"
];

// --- State Management ---
let state = {
  subjects: [],
  activeSubject: null,
  timer: 120,
  isPaused: false,
  timerStage: "question", // "question", "error", "max"
  extraTime: 0,
  notes: {},
  streak: 0,
  dailyGoalAlert: "",
  currentQuestion: 1,
  markedQuestions: [],
  summaryMode: false,
  reviewMode: false,
  reviewIndex: 0
};

function saveState() {
  localStorage.setItem("study-timer-v1", JSON.stringify(state));
}
function loadState() {
  const s = localStorage.getItem("study-timer-v1");
  if (s) state = { ...state, ...JSON.parse(s) };
  else {
    state.subjects = SUBJECTS.map(s => ({
      ...s, timeSpent: 0, status: "Not Started", questionCount: 0, progress: 0
    }));
  }
}
loadState();

// --- Utility Functions ---
function pickQuote() {
  return QUOTES[Math.floor(Math.random() * QUOTES.length)];
}
function timerClass(t) {
  if (t > 60) return "timer-green";
  if (t > 30) return "timer-yellow";
  return "timer-red";
}
function pad(num) {
  return num < 10 ? "0" + num : num;
}
function showPopup(msg) {
  document.getElementById("popup-text").textContent = msg;
  document.getElementById("popup").classList.remove("hidden");
}
function hidePopup() {
  document.getElementById("popup").classList.add("hidden");
}

// --- Main Render ---
function renderApp() {
  saveState();
  animateQuote();
  const app = document.getElementById("app");
  app.innerHTML = "";

  // Review Mode
  if (state.reviewMode) {
    app.appendChild(renderReviewMode());
    return;
  }
  // Summary Mode
  if (state.summaryMode) {
    app.appendChild(renderSummary());
    return;
  }

  app.appendChild(renderSubjectTable());

  if (state.activeSubject) {
    app.appendChild(renderTimerSection());
  }
}

function renderSubjectTable() {
  const div = document.createElement("div");
  div.innerHTML = `
    <h2>Subjects & Daily Goals</h2>
    <table class="subject-table">
      <thead>
        <tr>
          <th>Subject</th>
          <th>Daily Goal (min)</th>
          <th>Time Spent</th>
          <th>Questions</th>
          <th>Status</th>
          <th>Progress</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${state.subjects.map((s, i) => `
          <tr>
            <td>${s.name}</td>
            <td>${s.dailyGoal}</td>
            <td>${s.timeSpent}</td>
            <td>${s.questionCount}</td>
            <td class="${s.status === "In Progress" ? "status-in" : s.status === "Completed" ? "status-done" : "status-not"}">${s.status}</td>
            <td>
              <div class="progress-bar">
                <div class="progress-fill" style="width:${Math.min(100, (s.timeSpent/s.dailyGoal)*100)}%"></div>
              </div>
            </td>
            <td>
              <button class="btn btn-start" ${s.status === "In Progress" ? "disabled" : ""} data-index="${i}">Start</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <button class="btn btn-summary" id="show-summary">Show Summary</button>
    <button class="btn btn-review" id="show-review" ${state.markedQuestions.length === 0 ? "disabled" : ""}>
      Review Marked (${state.markedQuestions.length})
    </button>
  `;

  // Event: Subject Start
  div.querySelectorAll(".btn-start").forEach(btn => {
    btn.onclick = () => {
      const idx = +btn.dataset.index;
      state.activeSubject = state.subjects[idx].name;
      state.timer = 120;
      state.isPaused = false;
      state.currentQuestion = 1;
      state.timerStage = "question";
      state.extraTime = 0;
      state.subjects = state.subjects.map((s, i) => i === idx ? { ...s, status: "In Progress" } : s);
      renderApp();
    };
  });

  div.querySelector("#show-summary").onclick = () => {
    state.summaryMode = true;
    renderApp();
  };

  div.querySelector("#show-review").onclick = () => {
    state.reviewMode = true;
    state.reviewIndex = 0;
    renderApp();
  };

  return div;
}

function renderTimerSection() {
  const subj = state.subjects.find(s => s.name === state.activeSubject);
  const div = document.createElement("div");
  div.className = "timer-section";
  let timerLabel = state.timerStage === "question" ? "Question Timer" :
    state.timerStage === "error" ? "Error Analysis" : "Max Time Exceeded";
  
  let timerColor = timerClass(state.timer);

  div.innerHTML = `
    <div class="timer-title">${timerLabel} | ${state.activeSubject} - Q${state.currentQuestion}</div>
    <div class="timer-value ${timerColor}">${pad(Math.floor(state.timer/60))}:${pad(state.timer%60)}</div>
    <div>
      <button class="btn btn-action" id="correct">Answered Correctly</button>
      <button class="btn btn-action" id="extra">+30 sec</button>
      <button class="btn btn-review" id="mark">Mark for Review</button>
      <button class="btn ${state.isPaused ? "btn-resume" : "btn-pause"}" id="pause">${state.isPaused ? "Resume" : "Pause"}</button>
    </div>
    ${state.timerStage === "error" ? `
      <div style="margin-top:14px;">
        <label for="reflection">Reflection notes:</label><br>
        <textarea id="reflection">${state.notes[`${state.activeSubject}-Q${state.currentQuestion}`] || ""}</textarea>
      </div>
    ` : ""}
    <div style="margin-top:12px;">
      <span>Streak: ${state.streak > 0 ? `<span class="streak-fire">&#128293;</span>` : ""} ${state.streak}</span>
    </div>
    ${state.dailyGoalAlert ? `<div class="timer-title" style="color:#16a34a;">${state.dailyGoalAlert}</div>` : ""}
  `;

  // Action buttons
  div.querySelector("#correct").onclick = () => {
    nextQuestion(true);
    renderApp();
  };
  div.querySelector("#extra").onclick = () => {
    if (state.timerStage === "question" || (state.timerStage === "error" && state.extraTime < 120)) {
      state.timer += 30;
      if (state.timerStage === "error") state.extraTime += 30;
      renderApp();
    }
  };
  div.querySelector("#mark").onclick = () => {
    markCurrentQuestion();
    renderApp();
  };
  div.querySelector("#pause").onclick = () => {
    state.isPaused = !state.isPaused;
    renderApp();
  };
  if (state.timerStage === "error") {
    div.querySelector("#reflection").oninput = (e) => {
      state.notes[`${state.activeSubject}-Q${state.currentQuestion}`] = e.target.value;
      saveState();
    };
  }
  return div;
}

function renderSummary() {
  const div = document.createElement("div");
  div.innerHTML = `
    <h2>Daily Summary</h2>
    <table class="subject-table">
      <thead>
        <tr>
          <th>Subject</th>
          <th>Time Spent</th>
          <th>Questions Done</th>
          <th>Marked</th>
          <th>Progress</th>
        </tr>
      </thead>
      <tbody>
        ${state.subjects.map(s => `
          <tr>
            <td>${s.name}</td>
            <td>${s.timeSpent} min</td>
            <td>${s.questionCount}</td>
            <td>${state.markedQuestions.filter(mq => mq.startsWith(s.name)).length}</td>
            <td>
              <div class="progress-bar">
                <div class="progress-fill" style="width:${Math.min(100, (s.timeSpent/s.dailyGoal)*100)}%"></div>
              </div>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    <div style="margin:20px 0 10px 0; color:#22d3ee;">
      Total Streak: ${state.streak > 0 ? `<span class="streak-fire">&#128293;</span>` : ""} ${state.streak}
    </div>
    <button class="btn btn-summary" id="back-timer">Back to Timer</button>
  `;
  div.querySelector("#back-timer").onclick = () => {
    state.summaryMode = false;
    renderApp();
  };
  return div;
}

function renderReviewMode() {
  const div = document.createElement("div");
  const mq = state.markedQuestions[state.reviewIndex];
  div.innerHTML = `
    <h2>Review Marked Questions</h2>
    <div style="margin:14px 0;">
      <b>${mq}</b><br>
      <span style="color:#fbbf24;">Reflection Note:</span>
      <div style="background:#20232c;padding:9px 7px;border-radius:7px;margin-top:7px;">
        ${state.notes[mq] || "<span style='color:#888;'>No notes saved</span>"}
      </div>
    </div>
    <div>
      <button class="btn btn-action" id="prev" ${state.reviewIndex === 0 ? "disabled" : ""}>Prev</button>
      <button class="btn btn-action" id="next" ${state.reviewIndex === state.markedQuestions.length-1 ? "disabled" : ""}>Next</button>
      <button class="btn btn-summary" id="exit">Exit Review</button>
    </div>
  `;
  div.querySelector("#prev").onclick = () => {
    state.reviewIndex = Math.max(0, state.reviewIndex - 1);
    renderApp();
  };
  div.querySelector("#next").onclick = () => {
    state.reviewIndex = Math.min(state.markedQuestions.length-1, state.reviewIndex + 1);
    renderApp();
  };
  div.querySelector("#exit").onclick = () => {
    state.reviewMode = false;
    renderApp();
  };
  return div;
}

function animateQuote() {
  const mot = document.getElementById('motivation');
  if (!mot) return;
  mot.classList.add('fade');
  setTimeout(() => {
    mot.textContent = pickQuote();
    mot.classList.remove('fade');
  }, 500);
}

// --- Timer Loop ---
let timerInterval = null;
function startTimerLoop() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!state.activeSubject || state.isPaused || state.summaryMode || state.reviewMode) return;
    if (state.timer > 0) {
      state.timer--;
      renderApp();
    } else {
      if (state.timerStage === "question") {
        state.timerStage = "error";
        state.timer = 240;
        state.extraTime = 0;
        showPopup("Time's up! Enter error analysis.");
      } else if (state.timerStage === "error" && state.extraTime >= 120) {
        state.timerStage = "max";
        showPopup("Max error analysis time reached. Mark this question and review it later.");
        markCurrentQuestion();
        setTimeout(() => nextQuestion(false), 1000);
      }
      renderApp();
    }
  }, 1000);
}

// --- Core Logic ---
function nextQuestion(answeredCorrect) {
  if (answeredCorrect) {
    state.streak++;
  } else {
    state.streak = 0;
  }
  // Update subject stats
  const idx = state.subjects.findIndex(s => s.name === state.activeSubject);
  state.subjects[idx].timeSpent += 2;
  state.subjects[idx].questionCount++;
  // Check daily goal
  if (state.subjects[idx].timeSpent >= state.subjects[idx].dailyGoal && state.subjects[idx].status !== "Completed") {
    state.subjects[idx].status = "Completed";
    state.dailyGoalAlert = `🎉 Congratulations! You've reached your daily goal for ${state.subjects[idx].name}!`;
    setTimeout(() => { state.dailyGoalAlert = ""; renderApp(); }, 3500);
  }
  // Next question
  state.currentQuestion++;
  state.timer = 120;
  state.timerStage = "question";
  state.extraTime = 0;
  saveState();
}

function markCurrentQuestion() {
  const qkey = `${state.activeSubject}-Q${state.currentQuestion}`;
  if (!state.markedQuestions.includes(qkey)) {
    state.markedQuestions.push(qkey);
  }
  if (!(qkey in state.notes)) {
    state.notes[qkey] = "";
  }
  saveState();
}

// --- Popup Event ---
document.getElementById("popup-close").onclick = () => {
  hidePopup();
  renderApp();
};

// --- Start ---
renderApp();
startTimerLoop();