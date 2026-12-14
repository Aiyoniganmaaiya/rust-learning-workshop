(() => {
  const flatLessons = stages.flatMap((stage, stageIndex) => stage.lessons.map((lesson, lessonIndex) => ({ ...lesson, stageId: stage.id, stageTitle: stage.title, stageIndex, lessonIndex })));
  const totalLessons = flatLessons.length;
  const storageKey = "rust-workshop-progress-v1";
  const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const today = localDate(new Date());
  const yesterday = localDate(new Date(Date.now() - 86400000));
  const initial = (() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || "{}"); }
    catch { return {}; }
  })();
  const state = {
    view: "learn",
    activeLessonId: flatLessons.some(item => item.id === initial.activeLessonId) ? initial.activeLessonId : flatLessons[0].id,
    activeProjectId: projects.some(item => item.id === initial.activeProjectId) ? initial.activeProjectId : projects[0].id,
    completed: Array.isArray(initial.completed) ? initial.completed : [],
    quizPassed: Array.isArray(initial.quizPassed) ? initial.quizPassed : [],
    projectSteps: initial.projectSteps && typeof initial.projectSteps === "object" ? initial.projectSteps : {},
    openStages: [flatLessons.find(item => item.id === initial.activeLessonId)?.stageId || stages[0].id],
    streak: initial.lastStudyDate === today ? (initial.streak || 1) : initial.lastStudyDate === yesterday ? (initial.streak || 0) + 1 : 1,
    lastStudyDate: today,
    searchQuery: ""
  };

  const mainView = document.getElementById("main-view");
  const coachPanel = document.getElementById("coach-panel");
  const stageList = document.getElementById("stage-list");
  const toastBox = document.getElementById("toast");
  let toastTimer;
  saveState();

  function persistable() {
    return { activeLessonId: state.activeLessonId, activeProjectId: state.activeProjectId, completed: state.completed, quizPassed: state.quizPassed, projectSteps: state.projectSteps, streak: state.streak, lastStudyDate: state.lastStudyDate };
  }
  function saveState() {
    try { localStorage.setItem(storageKey, JSON.stringify(persistable())); } catch { /* Private browsing may block storage. */ }
    updateProgress();
  }
  function updateProgress() {
    const done = state.completed.length;
    const percent = Math.round(done / totalLessons * 100);
    document.getElementById("progress-label").textContent = `${done} / ${totalLessons} 课`;
    document.getElementById("progress-percent").textContent = `${percent}%`;
    document.getElementById("progress-bar").style.width = `${percent}%`;
    document.getElementById("streak-count").textContent = `${state.streak} 天`;
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }
  function currentLesson() { return flatLessons.find(item => item.id === state.activeLessonId) || flatLessons[0]; }
  function showToast(message) {
    toastBox.textContent = message;
    toastBox.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBox.classList.remove("show"), 2200);
  }
  function stageDoneCount(stage) { return stage.lessons.filter(lesson => state.completed.includes(lesson.id)).length; }
  function nextIncomplete(stage) { return stage.lessons.find(lesson => !state.completed.includes(lesson.id)) || stage.lessons[0]; }

  function renderSidebar() {
    stageList.innerHTML = stages.map((stage, index) => {
      const open = state.openStages.includes(stage.id);
      const done = stageDoneCount(stage);
      return `<section class="stage-group ${open ? "open" : ""}">
        <button class="stage-heading ${done === stage.lessons.length ? "complete" : ""}" data-action="toggle-stage" data-stage="${stage.id}" aria-expanded="${open}">
          <span class="stage-number">${String(index + 1).padStart(2, "0")}</span>
          <span class="stage-copy"><strong>${esc(stage.title)}</strong><small>${done}/${stage.lessons.length} 课 · ${esc(stage.subtitle)}</small></span>
          <span class="stage-state">${done === stage.lessons.length ? "✓" : open ? "−" : "+"}</span>
        </button>
        <div class="lesson-links">${stage.lessons.map(lesson => `<button class="lesson-link ${state.activeLessonId === lesson.id ? "selected" : ""}" data-action="open-lesson" data-lesson="${lesson.id}">${state.completed.includes(lesson.id) ? "✓ " : ""}${esc(lesson.title)}</button>`).join("")}</div>
      </section>`;
    }).join("");
    updateProgress();
  }

  function setView(view) {
    state.view = view;
    document.querySelectorAll(".nav-tab").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    if (view === "learn") renderLearn();
    if (view === "projects") renderProjects();
    if (view === "glossary") renderGlossary();
    renderSidebar();
    mainView.focus({ preventScroll: true });
  }

  function renderLearn() {
    renderSidebar();
    mainView.innerHTML = `<div class="crumbs"><b>我的学习桌</b><span>/</span>今天从这里开始</div>
      <div class="welcome-grid">
        <section class="welcome-card"><p class="eyebrow">HELLO, RUST LEARNER</p><h1>先学会一小步，<br>再多学会一小步。</h1><p>Rust 一开始会问很多问题。没关系，我们把每个问题拆小，用简单例子慢慢回答。</p><button class="button" data-action="continue">${state.completed.length ? "继续上次进度" : "从第一课开始"} <span>→</span></button></section>
        <section class="side-welcome"><div><span class="tiny-label">TODAY'S SMALL GOAL</span><strong>${state.completed.length ? "再完成一小课" : "把程序跑起来"}</strong><p>认真读一遍、动手改一点、做一道检查题。今天的任务就完成了。</p></div><button class="button secondary small" data-action="open-projects">看项目路线 ↗</button></section>
      </div>
      <div class="section-heading"><div><h2>九个小阶段</h2><p>先懂怎么用，再慢慢明白为什么。</p></div><button class="text-button" data-action="open-glossary">遇到生词？查词语小抄 ↗</button></div>
      <div class="stage-cards">${stages.map((stage, index) => {
        const done = stageDoneCount(stage), first = stage.lessons[0];
        const subtitle = stage.subtitle;
        return `<button class="stage-card" data-action="start-stage" data-stage="${stage.id}"><div class="stage-card-top"><span>STAGE ${String(index + 1).padStart(2, "0")}</span><span class="status-pill">${done === stage.lessons.length ? "已完成" : done ? `${done}/${stage.lessons.length} 完成` : "等你来"}</span></div><h3>${esc(stage.title)}</h3><p>${esc(subtitle)} · ${esc(first.title)}开始</p><div class="mini-track"><span style="width:${done / stage.lessons.length * 100}%"></span></div></button>`;
      }).join("")}</div>
      <div class="section-heading"><div><h2>完成之后，拿来做点东西</h2><p>用真正的小项目，把知识串起来。</p></div><button class="text-button" data-action="open-projects">进入项目工坊 →</button></div>
      <div class="projects-intro"><div><strong>边学边做，比背完一整本更踏实。</strong><p>待办清单 → 日志分析 → 口袋笔记 API。每个项目都拆成可以一项项勾掉的小步骤。</p></div><button class="button secondary" data-action="open-projects">查看三个项目</button></div>`;
    coachPanel.innerHTML = `<p class="coach-title">你的学习面板</p><div class="coach-card"><h3>现在已经走了 ${Math.round(state.completed.length / totalLessons * 100)}%</h3><p>一共 ${totalLessons} 节短课。可以按顺序学，也可以点进你最想弄懂的主题。</p></div><div class="coach-card"><h3>学习小约定</h3><div class="coach-check"><span class="check-icon">1</span><span>先看生活里的例子</span></div><div class="coach-check"><span class="check-icon">2</span><span>自己改一处代码</span></div><div class="coach-check"><span class="check-icon">3</span><span>用选择题确认理解</span></div></div><div class="coach-card"><h3>写 Rust 的地方</h3><p>本网站的代码区用于阅读和改写。需要真实编译时，把代码放进官方在线 Playground。</p><a class="playground-link" href="https://play.rust-lang.org/" target="_blank" rel="noreferrer">打开 Rust Playground <span>↗</span></a></div>`;
  }

  function lessonCoach(lesson) {
    const stage = stages.find(item => item.id === lesson.stageId);
    const currentIndex = flatLessons.findIndex(item => item.id === lesson.id);
    const doneText = state.completed.includes(lesson.id) ? "这课已标记完成" : "读完后可以自己标记完成";
    return `<p class="coach-title">课程小助手</p>
      <div class="coach-card"><h3>这节课结束时，你会</h3><p>${esc(lesson.summary)} 不需要一次背下来，知道去哪查就很好。</p></div>
      <div class="coach-card"><h3>这一阶段</h3>${stage.lessons.map((item, index) => `<div class="outline-item ${item.id === lesson.id ? "current" : ""}"><b>${String(index + 1).padStart(2, "0")}</b><span>${esc(item.title)}</span></div>`).join("")}</div>
      <div class="coach-card"><h3>进度记录</h3><p>${doneText}${state.quizPassed.includes(lesson.id) ? " · 检查题已通过" : ""}</p><div class="lesson-nav-buttons"><button class="button ghost small" data-action="prev-lesson" ${currentIndex === 0 ? "disabled" : ""}>← 上一课</button><button class="button ghost small" data-action="next-lesson" ${currentIndex === flatLessons.length - 1 ? "disabled" : ""}>下一课 →</button></div><button class="button secondary small mark-done" data-action="complete-lesson">${state.completed.includes(lesson.id) ? "✓ 已完成" : "标记这课完成"}</button></div>
      <div class="coach-card"><h3>想真的运行代码？</h3><p>代码区是讲解预览，不会在本站调用 Rust 编译器。这里可以把示例复制到官方 Playground 真实运行。</p><a class="playground-link" href="https://play.rust-lang.org/" target="_blank" rel="noreferrer">打开在线编译器 <span>↗</span></a></div>`;
  }

  function renderLesson() {
    const lesson = currentLesson();
    const stage = stages.find(item => item.id === lesson.stageId);
    const globalIndex = flatLessons.findIndex(item => item.id === lesson.id);
    const isDone = state.completed.includes(lesson.id);
    const quizDone = state.quizPassed.includes(lesson.id);
    state.openStages = [lesson.stageId];
    renderSidebar();
    mainView.innerHTML = `<div class="crumbs"><button class="text-button" data-action="home">学习路线</button><span>/</span>${esc(stage.title)}<span>/</span><b>第 ${lesson.lessonIndex + 1} 课</b></div>
      <header class="lesson-head"><div class="lesson-topline"><span class="tag">阶段 ${lesson.stageIndex + 1}</span><span class="tag ${stage.color === "orange" ? "orange" : stage.color === "blue" ? "blue" : ""}">${lesson.time}</span>${quizDone ? `<span class="tag">已通过检查</span>` : ""}</div><h1>${esc(lesson.title)}</h1><p>${esc(lesson.summary)}</p><div class="lesson-meta"><span>约 ${lesson.time}</span><span>·</span><span>${state.completed.length} / ${totalLessons} 课已完成</span><span>·</span><span>可以随时回来看</span></div></header>
      <div class="lesson-layout"><div class="lesson-content">
        <section class="content-card" id="idea"><h2>先用一句话说明白</h2><p>${esc(lesson.idea)}</p><div class="plain-analogy"><strong>生活里的比喻：</strong> ${esc(lesson.analogy)}</div><ul class="takeaway-list">${lesson.points.map(point => `<li>${esc(point)}</li>`).join("")}</ul></section>
        <section class="content-card code-card" id="example"><div class="code-toolbar"><span class="window-dots"><i></i><i></i><i></i></span><span class="file-name">src/main.rs · 可编辑示例</span><span class="spacer"></span><button class="copy-button" data-action="copy-code">复制代码</button></div><textarea class="code-editor" spellcheck="false" aria-label="可编辑的 Rust 代码示例">${esc(lesson.code)}</textarea><div class="run-row"><button class="button small run-button" data-action="show-explanation">看这段代码的讲解</button><small>这是讲解预览，不会调用编译器。<br>改了代码后请放进 Playground 真实运行。</small></div><div class="demo-output" id="demo-output"><strong>示例效果 / 讲解</strong><br>${esc(lesson.output)}<br><br>${esc(lesson.explanation)}</div></section>
        <section class="practice-card" id="practice"><span class="practice-kicker">YOUR TURN · 自己动一下</span><h2>现在轮到你了</h2><p>${esc(lesson.challenge)}</p><button class="button ghost small" data-action="show-hint">给我一个小提示</button><div class="hint-panel" id="hint-panel">${esc(lesson.hint)}</div></section>
        <section class="quiz-card" id="quiz"><h2>一分钟理解检查</h2><div class="quiz-question">${esc(lesson.quiz.q)}</div><div class="quiz-options">${lesson.quiz.options.map((option, index) => `<label class="quiz-option"><input type="radio" name="lesson-quiz" value="${index}"><span>${esc(option)}</span></label>`).join("")}</div><div id="quiz-feedback" class="quiz-feedback"></div><div class="quiz-actions"><button class="text-button" data-action="quiz-reset">重新选</button><button class="button small" data-action="check-quiz">检查答案</button></div></section>
        <div class="lesson-nav-buttons"><button class="button ghost small" data-action="prev-lesson" ${globalIndex === 0 ? "disabled" : ""}>← 上一课</button><button class="button secondary small" data-action="complete-lesson">${isDone ? "✓ 已完成" : "完成这课"}</button><button class="button ghost small" data-action="next-lesson" ${globalIndex === flatLessons.length - 1 ? "disabled" : ""}>下一课 →</button></div>
      </div><aside class="lesson-sidebar"><section class="lesson-side-card"><h3>这课的三个小步骤</h3><div class="outline-item current"><b>01</b><span>先看懂一句话</span></div><div class="outline-item"><b>02</b><span>读示例、自己改</span></div><div class="outline-item"><b>03</b><span>做一道检查题</span></div></section><section class="lesson-side-card"><h3>卡住时记住</h3><div class="key-tip">看不懂报错，不代表你不适合编程。先找报错指向哪一行，再看它提到了哪个名字或类型。</div></section><section class="lesson-side-card"><h3>这节课的小挑战</h3><p style="font-size:9px;color:#849087;line-height:1.7;margin:0">不要追求一次全写对。先预测会发生什么，再运行或检查答案。</p></section><div class="lesson-done-banner ${isDone ? "show" : ""}">这课已经记入进度。你可以继续下一课，也可以再练一次。</div></aside></div>`;
    coachPanel.innerHTML = lessonCoach(lesson);
  }

  function renderProjects() {
    renderSidebar();
    const project = projects.find(item => item.id === state.activeProjectId) || projects[0];
    const stepsState = state.projectSteps[project.id] || [];
    mainView.innerHTML = `<div class="crumbs"><button class="text-button" data-action="home">学习路线</button><span>/</span><b>项目工坊</b></div><div class="view-title"><div><p class="eyebrow">BUILD SOMETHING REAL</p><h1>项目工坊</h1><p>把小知识拼成能运行、能解释、能继续修改的程序。</p></div></div>
      <div class="projects-intro"><div><strong>先做小版本，再慢慢加功能。</strong><p>每个项目都拆成六个里程碑。点选一个项目，再勾掉已完成的步骤；进度会保存在这台设备上。</p></div><span class="tag">3 个原创项目</span></div>
      <div class="project-grid">${projects.map(item => { const checks = state.projectSteps[item.id] || []; const done = checks.filter(Boolean).length; return `<article class="project-card" style="${item.id === project.id ? "border-color:#a8cbb3;box-shadow:0 8px 28px rgba(30,48,38,.07)" : ""}"><span class="project-icon">${item.icon}</span><span class="project-level">${esc(item.level)}</span><h2>${esc(item.title)}</h2><p>${esc(item.description)}</p><div class="project-tags">${item.skills.map(skill => `<span>${esc(skill)}</span>`).join("")}</div><div class="project-progress"><label><span>里程碑</span><span>${done}/${item.steps.length}</span></label><div class="mini-track"><span style="width:${done / item.steps.length * 100}%"></span></div></div><button class="button secondary small" data-action="select-project" data-project="${item.id}">${item.id === project.id ? "正在查看" : "展开项目路线 →"}</button></article>`; }).join("")}</div>
      <section class="project-detail"><div class="project-detail-head"><div><h2>${esc(project.title)}：一步一步来</h2><p>${esc(project.tagline)} · ${stepsState.filter(Boolean).length}/${project.steps.length} 项已完成</p></div><span class="tag">${esc(project.level.split("·")[1].trim())}</span></div><div class="project-steps">${project.steps.map(([title, description], index) => `<label class="project-step ${stepsState[index] ? "done" : ""}"><input type="checkbox" data-action="project-step" data-project="${project.id}" data-step="${index}" ${stepsState[index] ? "checked" : ""}><span><strong>${String(index + 1).padStart(2, "0")} · ${esc(title)}</strong><small>${esc(description)}</small></span></label>`).join("")}</div></section>`;
    coachPanel.innerHTML = `<p class="coach-title">做项目的小建议</p><div class="coach-card"><h3>先定义“做好了”</h3><p>动手前写下程序要接收什么、成功时返回什么、失败时怎么解释。这样不会一上来就写乱。</p></div><div class="coach-card"><h3>每一步都能检查</h3><p>先完成一个最小版本，运行一下，再继续加功能。一次只改一件事，出错时更好找原因。</p></div><div class="coach-card"><h3>项目中遇到新概念</h3><p>回到学习路线用搜索找关键词，或在词语小抄里查简短解释。</p><button class="button secondary small" data-action="open-glossary" style="margin-top:11px">打开词语小抄</button></div>`;
  }

  function renderGlossary(query = "") {
    renderSidebar();
    const normalized = query.trim().toLowerCase();
    const matches = glossary.filter(([word, english, description]) => !normalized || `${word} ${english} ${description}`.toLowerCase().includes(normalized));
    mainView.innerHTML = `<div class="crumbs"><button class="text-button" data-action="home">学习路线</button><span>/</span><b>词语小抄</b></div><div class="view-title"><div><p class="eyebrow">PLAIN WORDS FOR RUST</p><h1>词语小抄</h1><p>一句话解释一个生词。先拿来用，之后再慢慢深入。</p></div></div><input class="glossary-search" type="search" id="glossary-search" placeholder="输入词语，例如：借用、Result、迭代器" value="${esc(query)}" aria-label="搜索词语"><div id="glossary-results" class="glossary-grid">${matches.length ? matches.map(([word, english, description]) => `<article class="glossary-item"><h2>${esc(word)} <span>${esc(english)}</span></h2><p>${esc(description)}</p></article>`).join("") : `<div class="empty-state" style="grid-column:1/-1"><strong>没找到这个词</strong>试试英文名，或者换成更短的关键词。</div>`}</div>`;
    coachPanel.innerHTML = `<p class="coach-title">查词小建议</p><div class="coach-card"><h3>先读短解释</h3><p>遇到新概念时，不必停下来一次读完所有细节。知道它大概解决什么问题，就可以继续看例子。</p></div><div class="coach-card"><h3>再回到代码里找它</h3><p>查完词语后，回到课程示例，看看这个概念出现在什么位置。</p><button class="button secondary small" data-action="home" style="margin-top:11px">回学习路线</button></div>`;
    const input = document.getElementById("glossary-search");
    input.addEventListener("input", event => renderGlossaryResults(event.target.value));
    input.focus({ preventScroll: true });
    input.setSelectionRange(query.length, query.length);
  }
  function renderGlossaryResults(query) {
    const normalized = query.trim().toLowerCase();
    const matches = glossary.filter(([word, english, description]) => !normalized || `${word} ${english} ${description}`.toLowerCase().includes(normalized));
    document.getElementById("glossary-results").innerHTML = matches.length ? matches.map(([word, english, description]) => `<article class="glossary-item"><h2>${esc(word)} <span>${esc(english)}</span></h2><p>${esc(description)}</p></article>`).join("") : `<div class="empty-state" style="grid-column:1/-1"><strong>没找到这个词</strong>试试英文名，或者换成更短的关键词。</div>`;
  }

  function openLesson(lessonId) {
    if (!flatLessons.some(item => item.id === lessonId)) return;
    state.activeLessonId = lessonId;
    state.view = "learn";
    state.lastStudyDate = today;
    document.querySelectorAll(".nav-tab").forEach(button => button.classList.toggle("active", button.dataset.view === "learn"));
    renderLesson();
    saveState();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function moveLesson(direction) {
    const current = flatLessons.findIndex(item => item.id === state.activeLessonId);
    const next = flatLessons[current + direction];
    if (next) openLesson(next.id);
  }
  function markComplete() {
    const lesson = currentLesson();
    if (!state.completed.includes(lesson.id)) state.completed.push(lesson.id);
    saveState();
    renderLesson();
    showToast("这节课已经记入进度，做得不错！");
  }
  function checkQuiz() {
    const selected = mainView.querySelector('input[name="lesson-quiz"]:checked');
    const feedback = document.getElementById("quiz-feedback");
    const lesson = currentLesson();
    if (!selected) {
      feedback.className = "quiz-feedback show try-again";
      feedback.textContent = "先选一个答案，不着急。";
      return;
    }
    if (Number(selected.value) === lesson.quiz.answer) {
      feedback.className = "quiz-feedback show correct";
      feedback.innerHTML = `<strong>答对了！</strong> ${esc(lesson.quiz.why)}`;
      if (!state.quizPassed.includes(lesson.id)) state.quizPassed.push(lesson.id);
      state.lastStudyDate = today;
      saveState();
      showToast("理解检查通过 ✓");
    } else {
      feedback.className = "quiz-feedback show try-again";
      feedback.innerHTML = `还差一点。${esc(lesson.quiz.why)}`;
    }
  }

  document.addEventListener("click", async event => {
    const viewButton = event.target.closest(".nav-tab");
    if (viewButton) { setView(viewButton.dataset.view); return; }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "continue") openLesson(nextIncomplete(stages.find(item => item.lessons.some(lesson => !state.completed.includes(lesson.id))) || stages[0]).id);
    else if (action === "start-stage") { const stage = stages.find(item => item.id === button.dataset.stage); state.openStages = [stage.id]; openLesson(nextIncomplete(stage).id); }
    else if (action === "open-lesson") openLesson(button.dataset.lesson);
    else if (action === "home") setView("learn");
    else if (action === "open-projects") setView("projects");
    else if (action === "open-glossary") setView("glossary");
    else if (action === "select-project") { state.activeProjectId = button.dataset.project; saveState(); renderProjects(); }
    else if (action === "complete-lesson") markComplete();
    else if (action === "prev-lesson") moveLesson(-1);
    else if (action === "next-lesson") moveLesson(1);
    else if (action === "check-quiz") checkQuiz();
    else if (action === "quiz-reset") { mainView.querySelectorAll('input[name="lesson-quiz"]').forEach(input => input.checked = false); const feedback = document.getElementById("quiz-feedback"); feedback.className = "quiz-feedback"; feedback.textContent = ""; }
    else if (action === "show-hint") document.getElementById("hint-panel").classList.toggle("show");
    else if (action === "show-explanation") document.getElementById("demo-output").classList.toggle("show");
    else if (action === "copy-code") {
      const editor = mainView.querySelector(".code-editor");
      try { await navigator.clipboard.writeText(editor.value); showToast("代码已复制"); }
      catch { editor.select(); document.execCommand("copy"); showToast("代码已复制"); }
    } else if (action === "toggle-stage") {
      const id = button.dataset.stage;
      state.openStages = state.openStages.includes(id) ? state.openStages.filter(item => item !== id) : [...state.openStages, id];
      renderSidebar();
    }
  });

  document.addEventListener("change", event => {
    const target = event.target;
    if (target.matches('[data-action="project-step"]')) {
      const projectId = target.dataset.project;
      const stepIndex = Number(target.dataset.step);
      const checks = [...(state.projectSteps[projectId] || [])];
      checks[stepIndex] = target.checked;
      state.projectSteps[projectId] = checks;
      saveState();
      renderProjects();
    }
  });
  mainView.addEventListener("input", event => {
    if (event.target.matches(".code-editor")) document.getElementById("demo-output")?.classList.remove("show");
  });
  document.getElementById("global-search").addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    const query = event.target.value.trim().toLowerCase();
    if (!query) return;
    const foundLesson = flatLessons.find(lesson => `${lesson.title} ${lesson.summary} ${lesson.idea}`.toLowerCase().includes(query));
    if (foundLesson) { openLesson(foundLesson.id); event.target.blur(); return; }
    setView("glossary");
    renderGlossary(event.target.value);
    event.target.blur();
  });
  document.getElementById("global-search").addEventListener("input", event => { state.searchQuery = event.target.value; });
  document.getElementById("reset-progress").addEventListener("click", () => {
    if (!window.confirm("要清空这台设备上保存的课程和项目进度吗？")) return;
    state.completed = []; state.quizPassed = []; state.projectSteps = {}; state.streak = 1; state.lastStudyDate = today; state.activeLessonId = flatLessons[0].id; state.activeProjectId = projects[0].id;
    saveState(); setView("learn"); showToast("进度已清空，可以重新开始。");
  });
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); document.getElementById("global-search").focus(); }
    if (event.altKey && event.key === "ArrowRight" && state.view === "learn" && document.querySelector(".lesson-head")) moveLesson(1);
    if (event.altKey && event.key === "ArrowLeft" && state.view === "learn" && document.querySelector(".lesson-head")) moveLesson(-1);
  });

  renderSidebar();
  if (initial.activeLessonId && flatLessons.some(item => item.id === initial.activeLessonId)) renderLesson();
  else renderLearn();
})();
