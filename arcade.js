const choices = [...document.querySelectorAll("[data-game]")];
const player = document.querySelector("#player");
const stage = document.querySelector("#stage");
const play = document.querySelector("#play");
const title = document.querySelector("#name");
const cover = play.querySelector("img");
const timer = document.querySelector("#timer");
const timerText = timer.querySelector("span");
const finished = document.querySelector("#finished");
const fullscreen = document.querySelector("#fullscreen");
const notice = document.querySelector("#status");
let selected;
let interval;
let messageTimeout;

function track(event, params = {}) {
  window.gtag?.("event", event, { game_slug: selected.dataset.game, ...params });
}

function message(text) {
  clearTimeout(messageTimeout);
  notice.textContent = text;
  messageTimeout = setTimeout(() => (notice.textContent = ""), 2800);
}

function stopTimer(done = false) {
  clearInterval(interval);
  interval = undefined;
  timer.setAttribute("aria-pressed", "false");
  timerText.textContent = done ? "Restart" : "Start timer";
  finished.hidden = !done;
}

function launch(placement) {
  let frame = stage.querySelector("iframe");
  if (!frame) {
    frame = document.createElement("iframe");
    frame.title = title.textContent;
    frame.allow = "autoplay; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = selected.dataset.src;
    play.hidden = true;
    stage.append(frame);
    track("game_launch", { placement });
  }
  frame.focus({ preventScroll: true });
  if (stage.getBoundingClientRect().top < 0 || timer.getBoundingClientRect().bottom > innerHeight) {
    player.scrollIntoView({ block: "start" });
  }
}

function select(choice) {
  if (choice === selected) return;
  selected = choice;
  stage.querySelector("iframe")?.remove();
  stopTimer();
  title.textContent = selected.querySelector("strong").textContent;
  play.setAttribute("aria-label", `Play ${title.textContent}`);
  cover.src = selected.dataset.cover;
  cover.alt = selected.dataset.alt;
  play.hidden = false;
  for (const button of choices) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
  for (const info of document.querySelectorAll("[data-info]")) {
    info.hidden = info.dataset.info !== selected.dataset.game;
  }
}

function playChoice(choice, placement) {
  select(choice);
  history.replaceState(null, "", `#${choice.dataset.game}`);
  launch(placement);
}

function readSelection() {
  select(choices.find((choice) => choice.dataset.game === location.hash.slice(1)) ?? choices[0]);
}

readSelection();
window.addEventListener("hashchange", readSelection);
play.addEventListener("click", () => launch("cover"));
for (const choice of choices) {
  choice.addEventListener("click", () => playChoice(choice, "picker"));
}
document.querySelector("#shuffle").addEventListener("click", () => {
  const others = choices.filter((choice) => choice !== selected);
  playChoice(others[Math.floor(Math.random() * others.length)], "shuffle");
});

// The timer belongs to the page. Never unload a cross-origin game when time runs out.
timer.addEventListener("click", () => {
  if (interval !== undefined) {
    stopTimer();
    return;
  }
  launch("timer");
  track("timer_start");
  finished.hidden = true;
  timer.setAttribute("aria-pressed", "true");
  const end = Date.now() + 60_000;
  timerText.textContent = "Stop 1:00";
  interval = setInterval(() => {
    const seconds = Math.ceil((end - Date.now()) / 1000);
    if (seconds <= 0) {
      stopTimer(true);
      track("timer_complete");
      message("Time’s up!");
    } else if (seconds < 60) {
      timerText.textContent = `Stop 0:${String(seconds).padStart(2, "0")}`;
    }
  }, 250);
});

if (document.fullscreenEnabled && player.requestFullscreen) {
  const consoleBox = document.querySelector(".wb-console");
  fullscreen.hidden = false;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await consoleBox.requestFullscreen();
    } catch {
      message("Fullscreen isn’t available here.");
    }
  });
  document.addEventListener("fullscreenchange", () => {
    fullscreen.title = document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen";
    fullscreen.setAttribute("aria-label", fullscreen.title);
  });
}

document.querySelector("#share").addEventListener("click", async () => {
  const url = new URL(location.pathname, location.origin);
  url.hash = selected.dataset.game;
  try {
    await navigator.clipboard.writeText(url.href);
    track("share", { method: "copy_link", content_type: "game", item_id: selected.dataset.game });
    message(`${title.textContent} link copied!`);
  } catch {
    window.prompt("Copy this game link", url.href);
  }
});

for (const link of document.querySelectorAll("a[href*='utm_content=']")) {
  const placement = new URL(link.href).searchParams.get("utm_content");
  link.addEventListener("click", () => track("whenbored_click", { placement }));
}
