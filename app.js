const modelRefs = {
  "body": null,
  "wing-front-left": "11947",
  "wing-front-right": "11946",
  "nose-fin": "11947",
  "nose-b": "11946",
  "hood-a": null,
  "hood-b": null,
  "hood-panel": null,
  "side-panel": "87080",
  "side-b": "87086",
  "fender": "42531",
  "fender-trim": "25214",
  "fin": "41669",
  "steering-wheel": null,
  "hose": "32201",
  "beam-3": null,
  "mid-3": null,
  "pin-3-axle": "11214",
  "stop": "32054",
  "front-pin": "18651",
  "axle-2": "32062",
  "bar2": null,
  "bar3": null,
  "bar4": null,
  "connector-l": "32014",
  "connector-round": "15100",
  "rod-end": "22961",
  "connector-perp": "63869",
  "side-t": null,
  "short-t": null,
  "angle-end": "32013",
  "through": null,
  "long-t": "32034",
  "sleeve": "59443",
  "half-bush": "4265c",
  "tile-slope": "54200",
  "stud-square": "3024",
  "tile1": "3070b",
  "headlight-base": "4032a",
  "tail-light": "98138"
};
function hd(p) {
  return "assets/hd/" + p.id + (p.id === "body" ? ".svg" : ".webp");
}
function modelLabel(id) {
  const ref = modelRefs[id];
  if (ref === null) return "依說明書重建的示意圖";
  return ref ? "LDraw " + ref + " · 近似模型" : "SolidWorks 零件模型";
}
const endpoint =
  "https://drawingcarcar-sync-powo.enchantingchick4.chatgpt.site/progress";
const $ = (q) => document.querySelector(q),
  sync = $("#sync"),
  group = $("#group"),
  person = $("#person"),
  search = $("#search"),
  dialog = $("dialog");
const groups = {
  body: "車身與外觀",
  Liftarms: "樑件",
  pins: "連接銷",
  X_rods: "軸與圓桿",
  connectors: "連接件",
  Bushs: "套筒",
  bricks: "積木與燈件",
  wheels: "輪組",
};
let parts = [],
  filter = "all",
  loading = false,
  ready = false,
  warning = "";
const pending = new Set();
function status() {
  sync.textContent = pending.size
    ? "儲存中…"
    : warning || (ready ? "已同步 · 重新整理" : "連線中");
}
function apply(p, v) {
  if (v && v.rev > p.rev) {
    p.rev = v.rev;
    p.done = !!v.done;
    p.by = v.by;
  }
}
async function refresh(manual = false) {
  if (loading || pending.size || !parts.length) return;
  loading = true;
  if (manual) warning = "";
  try {
    const res = await fetch(endpoint, { cache: "no-store" });
    if (!res.ok) throw Error();
    const data = await res.json();
    for (const p of parts)
      if (!pending.has(p.id) && !p.row.contains(document.activeElement))
        apply(
          p,
          data.find((x) => x.id === p.id),
        );
    ready = true;
    if (warning.startsWith("離線")) warning = "";
    render();
  } catch {
    warning = "離線 · 點此重連";
  } finally {
    loading = false;
    status();
  }
}
async function save(p, patch) {
  if (pending.has(p.id)) return;
  pending.add(p.id);
  warning = "";
  status();
  p.box.disabled = p.input.disabled = true;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      body: JSON.stringify({
        id: p.id,
        rev: p.rev,
        by: p.by,
        done: p.done,
        ...patch,
      }),
    });
    if (!res.ok && res.status !== 409) throw Error();
    apply(p, await res.json());
    if (res.status === 409) warning = p.number + " 已由他人修改，請核對後重試";
  } catch {
    warning = p.number + " 儲存未確認，點此重新讀取";
  } finally {
    pending.delete(p.id);
    render();
    status();
  }
}
function create(p) {
  let tr = (p.row = document.createElement("tr"));
  tr.innerHTML = `<td>${p.number}</td><td><button class="zoom" aria-label="放大 ${p.name}"><img loading="lazy" src="${hd(p)}" alt="${p.name}"></button></td><td><b>${p.name}</b><small>${groups[p.group]} · <a target="_blank" href="manual.pdf#page=${p.page}">PDF 第 ${p.page} 頁</a></small></td><td><label><input type="checkbox" aria-label="${p.name} 已完成"><span></span></label></td><td><input maxlength="60" placeholder="填寫姓名" aria-label="${p.name} 完成者"></td>`;
  p.box = tr.querySelector("input");
  p.input = tr.lastChild.querySelector("input");
  p.box.onchange = () => save(p, { done: p.box.checked });
  p.input.onchange = () => {
    if (p.input.value.trim() !== p.by) save(p, { by: p.input.value.trim() });
  };
  p.input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) p.input.blur();
  };
  tr.querySelector("button").onclick = () => {
    const model = dialog.querySelector("img");
    model.src = hd(p);
    model.alt = p.name;
    dialog.querySelector("figcaption").textContent = modelLabel(p.id);
    const wheel = ["wheelrim", "tire"].includes(p.id);
    dialog.querySelector(".reference").src = wheel ? "assets/hd/reference.jpg" : p.image;
    dialog.querySelector(".caption").textContent = wheel ? "說明書整車圖" : "說明書原圖";
    dialog.querySelector("h2").textContent = p.name;
    dialog.querySelector("a").href = tr.querySelector("a").href;
    dialog.showModal();
  };
  $("tbody").append(tr);
}
function render() {
  const done = parts.filter((p) => p.done).length;
  $("#total").textContent =
    done +
    " / " +
    parts.length +
    " 已完成　" +
    Math.round((done / parts.length) * 100) +
    "%";
  $("#bar").max = parts.length;
  $("#bar").value = done;
  const prev = person.value;
  const names = [...new Set(parts.map((p) => p.by).filter(Boolean))].sort();
  person.replaceChildren(
    new Option("全部完成者", ""),
    new Option("未填寫", "-"),
    ...names.map((n) => new Option(n, "@" + n)),
  );
  if ([...person.options].some((o) => o.value === prev)) person.value = prev;
  let rows = 0;
  for (const p of parts) {
    const s = p.done ? "done" : "todo";
    const hide =
      (filter !== "all" && filter !== s) ||
      (group.value && group.value !== p.group) ||
      (person.value && person.value !== (p.by ? "@" + p.by : "-")) ||
      ![p.name, p.number, p.group, groups[p.group], p.cad || ""]
        .join(" ")
        .toLowerCase()
        .includes(search.value.trim().toLowerCase());
    p.row.hidden = !!hide;
    if (!hide) rows++;
    if (pending.has(p.id)) continue;
    p.row.className = s;
    p.box.checked = p.done;
    p.box.nextSibling.textContent = p.done ? "已完成" : "未完成";
    p.input.disabled = p.box.disabled = !ready;
    if (document.activeElement !== p.input) p.input.value = p.by;
  }
  $("#empty").hidden = !!rows;
  for (const b of document.querySelectorAll("nav button"))
    b.setAttribute("aria-pressed", filter === b.dataset.s);
}
for (const b of document.querySelectorAll("nav button"))
  b.onclick = () => {
    filter = b.dataset.s;
    render();
  };
group.onchange = person.onchange = search.oninput = render;
$("#clear").onclick = () => {
  group.value = person.value = search.value = "";
  filter = "all";
  render();
};
sync.onclick = () => (parts.length ? refresh(true) : location.reload());
fetch("parts.json")
  .then((r) => r.json())
  .then((data) => {
    parts = data;
    for (const [key, label] of Object.entries(groups))
      group.add(new Option(label + " · " + key, key));
    for (const p of parts) {
      Object.assign(p, { rev: 0, by: "", done: p.initiallyDone });
      create(p);
    }
    render();
    refresh();
    setInterval(() => {
      if (!document.hidden) refresh();
    }, 8000);
    window.onfocus = () => refresh();
  })
  .catch(() => (sync.textContent = "清單載入失敗 · 重試"));
