(() => {
  const STORAGE_KEY = 'multiplayerInMultiverseScoresV1';

  function sanitizeName(name) {
    const clean = String(name ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18);

    return clean || 'Player';
  }

  function normalizeGameKey(game) {
    const key = String(game ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '');

    return key.slice(0, 32) || 'game';
  }

  function safeScore(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.max(0, Math.floor(numeric));
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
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
    return sanitizeName(name);
  }

  function nameKey(name) {
    return cleanName(name).toLocaleLowerCase();
  }

  function getTop(players) {
    if (!Array.isArray(players)) return null;

    const sanitizedPlayers = players
      .filter((player) => player && typeof player === 'object')
      .map((player) => ({
        name: cleanName(player.name),
        score: safeScore(player.score)
      }))
      .filter((player) => player.score > 0);

    if (!sanitizedPlayers.length) return null;

    return sanitizedPlayers.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))[0] || null;
  }

  function recordRun(game, name, score) {
    const gameKey = normalizeGameKey(game);
    const store = readStore();
    const gameRecord = store[gameKey] || { players: [], latest: null };
    if (!Array.isArray(gameRecord.players)) gameRecord.players = [];

    const playerName = cleanName(name);
    const normalized = nameKey(playerName);
    const points = safeScore(score);
    const player = gameRecord.players.find((entry) => entry.key === normalized);

    if (player) {
      player.name = playerName;
      player.score = Math.max(player.score || 0, points);
    } else {
      gameRecord.players.push({ key: normalized, name: playerName, score: points });
    }

    gameRecord.latest = { type: 'run', entries: [{ name: playerName, score: points }] };
    store[gameKey] = gameRecord;
    writeStore(store);
    return getTop(gameRecord.players);
  }

  function recordMatch(game, participants) {
    const gameKey = normalizeGameKey(game);
    const store = readStore();
    const gameRecord = store[gameKey] || { players: [], latest: null };
    if (!Array.isArray(gameRecord.players)) gameRecord.players = [];

    const entries = Array.isArray(participants)
      ? participants.map(({ name, score }) => ({
          name: cleanName(name),
          score: safeScore(score)
        }))
      : [];

    entries.forEach(({ name, score }) => {
      const normalized = nameKey(name);
      const player = gameRecord.players.find((entry) => entry.key === normalized);
      if (player) {
        player.name = name;
        player.score = safeScore(player.score + score);
      } else {
        gameRecord.players.push({ key: normalized, name, score });
      }
    });

    gameRecord.latest = { type: 'match', entries };
    store[gameKey] = gameRecord;
    writeStore(store);
    return getTop(gameRecord.players);
  }

  function getBest(game) {
    const gameKey = normalizeGameKey(game);
    return getTop((readStore()[gameKey] || { players: [] }).players);
  }

  function render(container, game) {
    if (!container) return;
    const gameKey = normalizeGameKey(game);
    const record = readStore()[gameKey] || { players: [], latest: null };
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
    if (record.latest && Array.isArray(record.latest.entries) && record.latest.entries.length) {
      const latest = record.latest.entries
        .map(({ name, score }) => `${cleanName(name)}: ${safeScore(score).toLocaleString()}${record.latest.type === 'match' ? ' pts' : ''}`)
        .join(' · ');
      latestLine.textContent = `${record.latest.type === 'match' ? 'Latest match scores' : 'Latest score'}: ${latest}`;
    } else {
      latestLine.textContent = 'Latest score: No games played yet';
    }
    container.appendChild(latestLine);
  }

  window.GameScores = { recordRun, recordMatch, getBest, render };
})();
