function fmtScore(val) {
  if (val === null || val === undefined || val === "") return "—";
  return Number(val).toFixed(2);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function loadData() {
  try {
    const res = await fetch("./data/playoffs.json", { cache: "no-store" });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback to window.PLAYOFFS_DATA when opened via file://
  }
  if (window.PLAYOFFS_DATA) {
    return window.PLAYOFFS_DATA;
  }
  throw new Error("Could not load playoffs.json or playoffs-data.js");
}

function renderStartersList(starters = [], isLive = false) {
  if (!starters.length) return "";
  const zeroCount = starters.filter((s) => s.points === 0).length;
  const label = isLive && zeroCount > 0
    ? `Week 15 starters (${zeroCount} at 0 pts / yet to play)`
    : "Week 15 starters";

  const items = starters
    .map(
      (s) => `
      <li class="starter-item ${isLive && s.points === 0 ? "is-zero" : ""}">
        <span>
          <span class="starter-pos">${escapeHtml(s.position)}</span>
          ${escapeHtml(s.name)}
          <span class="starter-pos">${escapeHtml(s.team)}</span>
        </span>
        <span class="starter-pts">${fmtScore(s.points)}</span>
      </li>`,
    )
    .join("");

  return `
    <details class="starters-details">
      <summary>
        <span>${escapeHtml(label)}</span>
        <span aria-hidden="true">▾</span>
      </summary>
      <ul class="starters-list">${items}</ul>
    </details>
  `;
}

function renderHeader(data) {
  const { meta } = data;
  document.title = `${meta.season} ${meta.leagueName} Playoffs`;
  document.getElementById("league-eyebrow").textContent = meta.leagueName;
  document.getElementById("page-title").textContent = `${meta.season} Playoffs`;

  const statusPill = document.getElementById("status-pill");
  const statusText = document.getElementById("status-text");
  statusText.textContent = meta.statusNote;
  if (meta.finalsFinalized || (meta.stage === "play-in" && meta.playInFinalized)) {
    statusPill.classList.add("is-final");
  }

  const sheetLink = document.getElementById("sheet-link");
  sheetLink.href = meta.sheetUrl;

  const updatedDate = new Date(meta.updatedAt);
  document.getElementById("updated-at").textContent = `Updated ${updatedDate.toLocaleString(
    undefined,
    { dateStyle: "medium", timeStyle: "short" },
  )}`;
  document.getElementById("week-indicator").textContent = `NFL Week ${meta.currentNflWeek} · Last finalized week: ${meta.lastScoredLeg}`;

  // Stepper states
  const steps = document.querySelectorAll("#stage-stepper .stage-step");
  steps.forEach((el) => {
    const st = el.dataset.stage;
    if (st === "play-in") {
      if (meta.playInFinalized) el.classList.add("is-done");
      else el.classList.add("is-active");
    } else if (st === "finals") {
      if (meta.finalsFinalized) el.classList.add("is-done");
      else if (meta.playInFinalized) el.classList.add("is-active");
    }
  });
}

function renderRound1(data) {
  const { meta, playInTeams, byeTeams } = data;
  const playInList = document.getElementById("playin-list");
  const byeList = document.getElementById("bye-list");
  const badge = document.getElementById("playin-badge");
  badge.textContent = meta.playInFinalized ? "Week 15 · Final" : "Week 15 · Live";

  const maxScore = Math.max(...playInTeams.map((t) => t.weeklyScores[15] ?? 0), 1);
  const cutLineScore = playInTeams[1]?.weeklyScores[15] ?? 0;
  const thirdPlaceScore = playInTeams[2]?.weeklyScores[15] ?? 0;

  const cardsHtml = [];
  playInTeams.forEach((team, idx) => {
    const score = team.weeklyScores[15] ?? 0;
    const pct = Math.max(4, Math.min(100, (score / maxScore) * 100));
    const isTop2 = idx < 2;
    const delta = isTop2 ? score - thirdPlaceScore : score - cutLineScore;
    const deltaLabel = isTop2
      ? `+${delta.toFixed(2)} above cut`
      : `${delta.toFixed(2)} behind cut`;

    const statusBadge = meta.playInFinalized
      ? isTop2
        ? `<span class="badge badge-green">Advanced</span>`
        : `<span class="badge badge-red">Eliminated</span>`
      : isTop2
        ? `<span class="badge badge-green">Advancing</span>`
        : `<span class="badge badge-amber">Chasing</span>`;

    cardsHtml.push(`
      <article class="team-card ${isTop2 ? "is-advancing" : "is-trailing"}">
        <div class="team-card-top">
          <div class="team-ident">
            <div class="rank-chip" aria-label="Play-In rank ${team.playInRank}">${team.playInRank}</div>
            <div class="team-names">
              <div class="owner-line">
                <span class="owner-name">${escapeHtml(team.ownerName)}</span>
                <span class="badge badge-seed">Seed #${team.seed}</span>
                ${
                  team.isDivisionWinner
                    ? `<span class="badge badge-div">${escapeHtml(team.qualification)}</span>`
                    : ""
                }
                ${statusBadge}
              </div>
              <div class="team-sub">
                ${escapeHtml(team.teamName)} · ${team.vp} VP · ${team.trueWins} TW · ${fmtScore(team.pointsFor)} PF
              </div>
            </div>
          </div>
          <div class="score-block">
            <div class="score-value">${fmtScore(score)}</div>
            <div class="score-delta ${isTop2 ? "is-positive" : "is-negative"}">${deltaLabel}</div>
          </div>
        </div>
        <div class="score-bar-track" aria-hidden="true">
          <div class="score-bar-fill" style="inline-size: ${pct.toFixed(1)}%"></div>
        </div>
        ${renderStartersList(team.weeklyStarters?.[15], !meta.playInFinalized)}
      </article>
    `);

    if (idx === 1) {
      cardsHtml.push(`
        <div class="cut-line" role="separator">
          <span>Top 2 Advance Cut Line (${fmtScore(cutLineScore)} pts)</span>
        </div>
      `);
    }
  });

  playInList.innerHTML = cardsHtml.join("");

  byeList.innerHTML = byeTeams
    .map(
      (team) => `
      <article class="bye-card">
        <div class="owner-line">
          <span class="owner-name">${escapeHtml(team.ownerName)}</span>
          <span class="badge badge-div">Seed #${team.seed} · BYE</span>
        </div>
        <div class="team-sub">${escapeHtml(team.teamName)} · ${escapeHtml(team.qualification)}</div>
        <div class="bye-card-stats">
          <span><strong>${team.vp}</strong> VP</span>
          <span><strong>${team.trueWins}</strong> TW</span>
          <span><strong>${fmtScore(team.pointsFor)}</strong> PF</span>
          <span>Wk 15 (off): <strong>${fmtScore(team.weeklyScores[15])}</strong></span>
        </div>
      </article>
    `,
    )
    .join("");
}

function renderFinals(data) {
  const { meta, finalContenders } = data;
  const tbody = document.getElementById("finals-tbody");
  const sub = document.getElementById("finals-sub");
  const badge = document.getElementById("finals-badge");

  if (!meta.playInFinalized) {
    sub.textContent =
      "Cumulative points across Weeks 16 & 17. Play-In spots are projected based on live Week 15 scores.";
    badge.textContent = "Projected Field";
  } else if (meta.finalsFinalized) {
    badge.textContent = "Final";
  } else {
    badge.textContent = `Week ${meta.currentNflWeek} Live`;
  }

  tbody.innerHTML = finalContenders
    .map((team, idx) => {
      const entryBadge = team.hasBye
        ? `<span class="badge badge-div">Seed #${team.seed} · BYE</span>`
        : team.isProjected
          ? `<span class="badge badge-amber">Projected Play-In #${team.playInRank}</span>`
          : `<span class="badge badge-green">Play-In #${team.playInRank}</span>`;

      return `
        <tr class="${team.isProjected ? "is-projected" : ""}">
          <td>${meta.currentNflWeek >= 16 ? idx + 1 : "—"}</td>
          <th scope="row">
            ${escapeHtml(team.ownerName)}
            <div class="team-sub">${escapeHtml(team.teamName)}</div>
          </th>
          <td>${entryBadge}</td>
          <td class="num">${fmtScore(team.week16Score)}</td>
          <td class="num">${fmtScore(team.week17Score)}</td>
          <td class="num total-cell">${meta.currentNflWeek >= 16 ? fmtScore(team.championshipTotal) : "—"}</td>
        </tr>
      `;
    })
    .join("");
}

function renderToiletBowl(data) {
  const { meta, toiletBowlTeams, format } = data;
  const tbody = document.getElementById("toilet-tbody");

  const rows = toiletBowlTeams.map((team, idx) => {
    const pathBadge = team.droppedFromPlayIn
      ? `<span class="badge badge-red">Play-In Drop</span>`
      : `<span class="badge badge-seed">Seed #${team.seed} (${team.vp} VP)</span>`;

    return `
      <tr>
        <td>${idx + 1}</td>
        <th scope="row">
          ${escapeHtml(team.ownerName)}
          <div class="team-sub">${escapeHtml(team.teamName)}</div>
        </th>
        <td>${pathBadge}</td>
        <td class="num">${fmtScore(team.tbWeek15)}</td>
        <td class="num">${fmtScore(team.tbWeek16)}</td>
        <td class="num">${fmtScore(team.tbWeek17)}</td>
        <td class="num total-cell">${fmtScore(team.tbTotal)}</td>
      </tr>
    `;
  });

  if (!meta.playInFinalized) {
    rows.push(`
      <tr class="is-projected">
        <td>—</td>
        <th scope="row">2 Eliminated Play-In Teams</th>
        <td><span class="badge badge-amber">Join in Week 16</span></td>
        <td class="num">Lowest Wk 15</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num">—</td>
      </tr>
    `);
  }

  tbody.innerHTML = rows.join("");

  const prizesStrip = document.getElementById("prizes-strip");
  prizesStrip.innerHTML = format.toiletBowlPrizes
    .map(
      (p) => `
      <div class="prize-card">
        <span class="prize-place">${escapeHtml(p.place)}</span>
        <span>${escapeHtml(p.prize)}</span>
      </div>
    `,
    )
    .join("");
}

function renderRules(data) {
  const { format } = data;
  const grid = document.getElementById("rules-grid");
  const items = [
    ["Qualification (6 Teams)", format.qualificationRule],
    ["First-Round BYE", format.byeRule],
    ["Week 15 Play-In", format.playInRule],
    ["Weeks 16–17 Final", format.finalRule],
  ];
  grid.innerHTML = items
    .map(
      ([title, body]) => `
      <div class="rule-item">
        <dt>${escapeHtml(title)}</dt>
        <dd>${escapeHtml(body)}</dd>
      </div>
    `,
    )
    .join("");
}

async function init() {
  try {
    const data = await loadData();
    renderHeader(data);
    renderRound1(data);
    renderFinals(data);
    renderToiletBowl(data);
    renderRules(data);
  } catch (err) {
    document.getElementById("status-text").textContent = "Failed to load playoff data";
    console.error(err);
  }
}

init();
