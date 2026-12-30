const $ = (s) => document.querySelector(s),
  box = $("textarea"),
  file = $("input[type=file]"),
  thread = $("article");
function add(root, tag, text = "", cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  root.append(el);
  return el;
}
function button(root, title, fn) {
  const b = add(root, "button", title);
  b.type = "button";
  b.onclick = fn;
  return b;
}
const { live, mode, chatReady, startVideo } = await (
  await fetch("/mode")
).json();
const key = "canvas-" + mode;
const local = mode === "local";
const videoFirst = local && (startVideo || !chatReady);
$("#policy").hidden = !local;

$("#mode").textContent = local
  ? "●  Qwen 2.5 · Local"
  : live
    ? "Live · Billable"
    : "Sample only";
$("#note").textContent = local
  ? "Qwen 1.5B  ·  Last 6 turns  ·  Enter to send"
  : live
    ? "Requests use fal credits"
    : "Sample only · Fixed artwork";
if (local) file.accept = "image/png,image/jpeg,image/webp";
else {
  $("#home p").textContent = "Describe a new image or attach a reference.";
  $("#ideas").hidden = true;
}
$("#close").onclick = () => $("aside").classList.remove("open");
let chats = JSON.parse(localStorage.getItem(key) || "[]"),
  chat = chats[0] || { turns: [] },
  busy = false;
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(chats));
  } catch {
    $("#note").textContent = "Browser storage full. New chats cannot be saved.";
  }
}
let reference,
  comparing = false;
const sample = "/example.png";
function versions() {
  return [
    { url: sample, title: "Original" },
    ...chat.turns
      .filter((t) => t.media?.[0]?.type === "image" && !t.restore)
      .map((t) => ({ url: t.media[0].url, title: t.prompt, parent: t.parent })),
  ];
}
function choose(url) {
  if (busy) return;
  chat.video = undefined;
  chat.selected = url;
  comparing = false;
  save();
  canvas();
  file.onchange();
}
function showVideo(url) {
  if (busy) return;
  chat.video = url;
  comparing = false;
  save();
  canvas();
  $("#player")
    .play()
    .catch(() => {});
}
function canvas() {
  const list = versions();
  const index = Math.max(
    0,
    list.findIndex((v) => v.url === chat.selected),
  );
  const current = list[index];
  const image = $("#preview");
  if (image.getAttribute("src") !== current.url) {
    image.onload = () => {
      image.style.width =
        "min(86cqw, " +
        (86 * image.naturalWidth) / image.naturalHeight +
        "cqh)";
      if (!chat.video)
        $("#dimensions").textContent =
          image.naturalWidth + " × " + image.naturalHeight;
    };
    image.src = current.url;
  }
  $("#selection").textContent =
    (index ? "V" + index + "  /  " : "") + current.title;
  $("#compare").disabled = !index || !current.parent;
  $("#frame").classList.toggle("comparing", comparing);
  $("#before").hidden = $("#split").hidden = !comparing;
  $("#compare").textContent = comparing ? "Done" : "◧ Compare";
  if (comparing) {
    $("#before").src = current.parent;
    $("#split").oninput();
  }
  $("#versions").replaceChildren();
  list.forEach((v, i) => {
    const b = button($("#versions"), "", () => choose(v.url));
    b.title = v.title;
    b.setAttribute("aria-label", "Select version " + i);
    b.classList.toggle("active", index === i);
    add(b, "img").src = v.url;
    add(b, "span", i ? "V" + i : "Base");
  });
  if (!chat.video)
    $("#versions .active").scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  const player = $("#player");
  const clips = chat.turns.flatMap((t) =>
    (t.media || []).filter((m) => m.type === "video"),
  );
  for (const [i, clip] of clips.entries()) {
    const buttonEl = button($("#versions"), "▶ Clip " + (i + 1), () =>
      showVideo(clip.url),
    );
    buttonEl.className = "clip" + (chat.video === clip.url ? " active" : "");
  }
  const previouslyHidden = player.hidden;
  player.hidden = !chat.video;
  $("#frame").hidden = !!chat.video;
  if (chat.video) {
    $("#versions .clip.active")?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });

    for (const el of document.querySelectorAll("#versions button:not(.clip)"))
      el.classList.remove("active");
    if (player.getAttribute("src") !== chat.video || previouslyHidden) {
      player.src = chat.video;
      player.play().catch(() => {});
    }
    $("#dimensions").textContent = local ? "720 × 720  ·  5 s" : "Video";
    $("#selection").textContent = local
      ? "AnimateDiff-Lightning  /  MP4"
      : "Video";
    $("#compare").disabled = true;
  } else {
    player.pause();
    if (image.complete)
      $("#dimensions").textContent =
        image.naturalWidth + " × " + image.naturalHeight;
  }
  const last = chat.turns.at(-1);
  $("#progress").hidden = !busy;
  $("#progress").textContent = last?.phase || "Preparing your request…";
}
$("#compare").onclick = () => {
  comparing = !comparing;
  canvas();
};
$("#split").oninput = () =>
  ($("#before").style.clipPath =
    "inset(0 " + (100 - $("#split").value) + "% 0 0)");
$("#download").onclick = async () => {
  const src = chat.video || $("#preview").src;
  try {
    const response = await fetch(src);
    if (!response.ok) throw Error();
    const blob = await response.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CanvasMind." + blob.type.split("/")[1].split("+")[0];
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    window.open(src, "_blank", "noopener");
  }
};

function select(c) {
  if (busy) return;
  reference = undefined;
  chat = c;
  if (local) {
    $("#policy").value = videoFirst ? "video" : "auto";
    $("#policy").onchange();
  }
  comparing = false;
  box.value = "";
  file.value = "";
  file.onchange();
  $("aside").classList.remove("open");
  render();
}
$("#menu").onclick = () => $("aside").classList.toggle("open");
$("main").onclick = (e) => {
  if (e.target !== $("#menu")) $("aside").classList.remove("open");
};
$("#new").onclick = () => select({ turns: [] });
$("#clear").onclick = () => {
  if (!busy && confirm("Remove all chats in this mode from this browser?")) {
    chats = [];
    save();
    select({ turns: [] });
  }
};
for (const b of document.querySelectorAll("[data-prompt]"))
  b.onclick = () => {
    if (local) {
      $("#policy").value = b.id === "film" ? "video" : "auto";
      $("#policy").onchange();
    }
    box.value = b.dataset.prompt;
    box.focus();
  };
$("#policy").onchange = () => {
  const video = $("#policy").value === "video";
  $("#mode").textContent = video
    ? "●  AnimateDiff · Local"
    : "●  Qwen 2.5 · Local";
  $("#note").textContent = video
    ? "Canvas to video · 5 s · CPU rendering may take minutes"
    : "Qwen 1.5B · Last 6 turns · Enter to send";
  $("#attach").hidden = video;
  box.placeholder = video
    ? "Describe the scene and motion…"
    : "Ask a question or describe an edit…";
  if (video) {
    file.value = "";
    file.onchange();
  }
};
$("#attach").onclick = () => file.click();
file.onchange = () => {
  const a = $("#attachment");
  a.replaceChildren();
  if (file.files[0]) reference = undefined;
  if (reference)
    button(a, "Using result " + reference.number + " ×", () => {
      reference = undefined;
      file.onchange();
    });
  if (file.files[0])
    button(a, file.files[0].name + " ×", () => {
      file.value = "";
      file.onchange();
    });
};
function ask(root, t) {
  const p = t.pending;
  add(root, "b", p.prompt);
  const answer = (a) => submit(t, { id: t.id, request: p.id, answer: a });
  if (p.kind === "approval") {
    for (const decision of p.accepted_answers)
      button(root, decision, () => answer({ kind: "approval", decision }));
    return;
  }
  const form = add(root, "form");
  const fields = p.questions.map((q) => {
    const group = add(form, "fieldset");
    add(group, "legend", q.text);
    for (const o of q.options) {
      const label = add(group, "label");
      const i = add(label, "input");
      i.type = q.multiple ? "checkbox" : "radio";
      i.name = q.id;
      i.value = o.id;
      label.append(o.label);
    }
    const free = q.allow_text ? add(group, "input") : null;
    if (free) free.placeholder = "Your answer";
    return () => ({
      question_id: q.id,
      selected_option_ids: [...group.querySelectorAll(":checked")].map(
        (x) => x.value,
      ),
      text: free?.value.trim() || undefined,
    });
  });
  add(form, "button", "Continue");
  form.onsubmit = (e) => {
    e.preventDefault();
    const answers = fields.map((fn) => fn());
    if (answers.some((a) => !a.text && !a.selected_option_ids.length))
      return alert("Answer each question first.");
    answer({ kind: "answers", answers });
  };
}
function render() {
  $("nav").replaceChildren();
  for (const c of chats)
    button($("nav"), c.turns[0].prompt, () => select(c)).classList.toggle(
      "selected",
      chat === c,
    );
  $("#home").hidden = !!chat.turns.length;
  if (!chats.length) add($("nav"), "p", "Your chats will appear here.");
  canvas();
  thread.replaceChildren();
  const last = chat.turns.at(-1);
  for (const t of chat.turns) {
    add(thread, "div", t.prompt + (t.name ? "\n📎 " + t.name : ""), "user");
    const r = add(thread, "div", "", "reply");
    add(r, "small", "✳︎  CANVASMIND");
    if (t.text) add(r, "div", t.text);
    if (t.tools) add(r, "div", "✓  " + t.tools, "toolnote");
    if (t === last && !busy)
      for (const opt of t.options || [])
        button(r, opt, () => {
          box.value = opt;
          $("#compose").requestSubmit();
        });
    for (const m of t.media || []) {
      if (m.type === "video") {
        button(r, "▶ Play on canvas", () => showVideo(m.url));
        const a = add(r, "a", "Save MP4");
        a.href = m.url;
        a.download = "CanvasMind.mp4";
        a.className = "saveclip";
        continue;
      }
      const node = button(r, "", () => choose(m.url));
      node.className = "result";
      add(node, "img").src = m.url;
      add(node, "span", "View on canvas ↗");
    }
    if (t.error) add(r, "div", t.error, "error");
    if (t !== last) continue;
    if (busy && !t.text) add(r, "p", (t.phase || "Connecting") + "…");
    else if (t.pending) ask(r, t);
    else if (t.id && t.phase !== "finished")
      button(r, "Reconnect", () => submit(t, { resume: true, id: t.id }));
    else if (t.error || (!t.text && !t.media?.length))
      button(r, "Edit & retry" + (t.name ? " · reattach file" : ""), () => {
        box.value = t.prompt;
        box.focus();
      });
  }
  box.disabled =
    $("#policy").disabled =
    $("#send").disabled =
    $("#attach").disabled =
      busy || !!last?.pending || !!(last?.id && last.phase !== "finished");
  $("section").scrollTop = $("section").scrollHeight;
}
async function submit(t, payload) {
  if (busy) return;
  busy = true;
  t.error = null;
  render();
  save();
  try {
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw Error();
    let buffer = "";
    const update = (line) => {
      const data = JSON.parse(line);
      if (data.selected) chat.selected = data.selected;
      if (data.conversation) chat.conversation = data.conversation;
      if (data.id) delete t.pending;
      Object.assign(t, data);
      if (data.media?.[0]?.type === "video") chat.video = data.media[0].url;
      if (data.selected || data.media?.[0]?.type === "image") {
        chat.video = undefined;
        if (data.media?.[0]?.type === "image")
          chat.selected = data.media[0].url;
      }
      save();
      render();
    };
    for await (const chunk of response.body.pipeThrough(
      new TextDecoderStream(),
    )) {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) if (line) update(line);
    }
    if (buffer) update(buffer);
    if (!t.error && !t.pending && t.phase !== "finished") throw Error();
  } catch {
    t.error = local
      ? "Local connection interrupted. Check the results folder."
      : "Connection interrupted. Check fal activity before starting another task.";
  } finally {
    busy = false;
    save();
    render();
  }
}
$("#compose").onsubmit = async (e) => {
  e.preventDefault();
  const text = box.value.trim(),
    f = file.files[0];
  if (!text || busy || box.disabled) return;
  if (f && f.size > 10485760) return alert("Choose a file up to 10 MB.");
  let upload;
  if (f && local && !f.type.startsWith("image/"))
    return alert("Choose an image.");
  if (f && (live || local)) {
    const reader = new FileReader();
    busy = true;
    try {
      const data = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(f);
      });
      upload = { type: f.type, data };
    } catch {
      return alert("Unable to read the attachment.");
    } finally {
      busy = false;
    }
  }
  const previous = chat.selected || sample;
  const list = versions();
  const active = list.findIndex((v) => v.url === previous);
  const history = chat.turns
    .filter((t) => !t.error)
    .slice(-6)
    .map((t) => ({
      prompt: t.prompt,
      text: [t.text, t.tools].filter(Boolean).join(" • "),
    }));
  comparing = false;
  const t = { prompt: text, name: f?.name };
  reference = undefined;
  chat.turns.push(t);
  chats = [chat, ...chats.filter((c) => c !== chat)];
  box.value = "";
  await submit(t, {
    text,
    ...(local
      ? {
          video: $("#policy").value === "video",
          askOnly: $("#policy").value === "ask",
          history,
          previous,
          parent: list[active]?.parent,
          versions: list.map((v) => v.url),
          selection: f
            ? "uploaded image"
            : active === 0
              ? "V0 Mountain lake at sunset"
              : "V" + active + " " + list[active].title,
        }
      : {}),
    file: upload,
    conversation: chat.conversation,
  });
  if (!local || t.media?.length) {
    file.value = "";
    file.onchange();
  }
};
box.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("#compose").requestSubmit();
  }
};

if (videoFirst) {
  $("#policy").value = "video";
  $("#policy").onchange();
  if (!chatReady) {
    for (const opt of $("#policy").options)
      opt.disabled = opt.value !== "video";
    for (const b of document.querySelectorAll("#ideas button:not(#film)"))
      b.hidden = true;
    $("#home p").textContent =
      "Describe the motion you want for the selected image. Video runs locally and saves a five-second MP4.";
  }
}
render();
