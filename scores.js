(() => {
  const STORAGE_KEY = 'multiplayerInMultiverseScoresV1';

  function readStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
      console.warn('Could not save game scores in this browser.', error);
    }
  }

  function cleanName(name) {
    return String(name || '').trim().slice(0, 18) || 'Player';
  }

  function nameKey(name) {
    return cleanName(name).toLocaleLowerCase();
  }

  function getTop(players) {
    return [...players]
      .filter((player) => player.score > 0)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))[0] || null;
  }

  function recordRun(game, name, score) {
    const store = readStore();
    const gameRecord = store[game] || { players: [], latest: null };
    const playerName = cleanName(name);
    const normalized = nameKey(playerName);
    const points = Math.max(0, Math.floor(Number(score) || 0));
    const player = gameRecord.players.find((entry) => entry.key === normalized);

    if (player) {
      player.name = playerName;
      player.score = Math.max(player.score, points);
    } else {
      gameRecord.players.push({ key: normalized, name: playerName, score: points });
    }

    gameRecord.latest = { type: 'run', entries: [{ name: playerName, score: points }] };
    store[game] = gameRecord;
    writeStore(store);
    return getTop(gameRecord.players);
  }

  function recordMatch(game, participants) {
    const store = readStore();
    const gameRecord = store[game] || { players: [], latest: null };
    const entries = participants.map(({ name, score }) => ({
      name: cleanName(name),
      score: Math.max(0, Math.floor(Number(score) || 0))
    }));

    entries.forEach(({ name, score }) => {
      const normalized = nameKey(name);
      const player = gameRecord.players.find((entry) => entry.key === normalized);
      if (player) {
        player.name = name;
        player.score += score;
      } else {
        gameRecord.players.push({ key: normalized, name, score });
      }
    });

    gameRecord.latest = { type: 'match', entries };
    store[game] = gameRecord;
    writeStore(store);
    return getTop(gameRecord.players);
  }

  function getBest(game) {
    return getTop((readStore()[game] || { players: [] }).players);
  }

  function render(container, game) {
    if (!container) return;
    const record = readStore()[game] || { players: [], latest: null };
    const top = getTop(record.players);
    container.replaceChildren();

    const highLine = document.createElement('p');
    highLine.className = 'score-record-line';
    highLine.textContent = top
      ? `All-time high score: ${top.score.toLocaleString()} by ${top.name}`
      : 'All-time high score: No score yet';
    container.appendChild(highLine);

    const latestLine = document.createElement('p');
    latestLine.className = 'score-record-line';
    if (record.latest && record.latest.entries.length) {
      const latest = record.latest.entries
        .map(({ name, score }) => `${name}: ${score.toLocaleString()}${record.latest.type === 'match' ? ' pts' : ''}`)
        .join(' · ');
      latestLine.textContent = `${record.latest.type === 'match' ? 'Latest match scores' : 'Latest score'}: ${latest}`;
    } else {
      latestLine.textContent = 'Latest score: No games played yet';
    }
    container.appendChild(latestLine);
  }

  window.GameScores = { recordRun, recordMatch, getBest, render };
})();
