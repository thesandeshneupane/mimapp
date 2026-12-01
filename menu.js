(() => {
  const searchInput = document.getElementById('gameSearch');
  const clearSearchButton = document.getElementById('clearGameSearch');
  const resultsElement = document.getElementById('gameResults');
  const emptyElement = document.getElementById('gameEmpty');
  const filterButtons = [...document.querySelectorAll('[data-game-filter]')];
  const groups = [...document.querySelectorAll('.menu-group[data-game-category]')];
  const cards = groups.flatMap((group) => (
    [...group.querySelectorAll('.game-card')].map((card) => ({
      card,
      category: group.dataset.gameCategory,
      searchText: card.textContent.toLocaleLowerCase()
    }))
  ));
  let activeFilter = 'all';

  function updateMenu() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    const categoryCounts = { all: 0, multiplayer: 0, 'single-player': 0 };

    cards.forEach(({ card, category, searchText }) => {
      categoryCounts.all += 1;
      categoryCounts[category] += 1;
      const matchesQuery = !query || searchText.includes(query);
      const matchesFilter = activeFilter === 'all' || category === activeFilter;
      card.hidden = !matchesQuery || !matchesFilter;
      if (!card.hidden) visibleCount += 1;
    });

    groups.forEach((group) => {
      group.hidden = ![...group.querySelectorAll('.game-card')].some((card) => !card.hidden);
    });
    document.querySelectorAll('[data-filter-count]').forEach((countElement) => {
      countElement.textContent = categoryCounts[countElement.dataset.filterCount];
    });

    resultsElement.textContent = `${visibleCount} ${visibleCount === 1 ? 'game' : 'games'}`;
    emptyElement.hidden = visibleCount > 0;
    clearSearchButton.hidden = query.length === 0;
  }

  searchInput.addEventListener('input', updateMenu);
  clearSearchButton.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.focus();
    updateMenu();
  });

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.gameFilter;
      filterButtons.forEach((filterButton) => {
        filterButton.setAttribute('aria-pressed', String(filterButton === button));
      });
      updateMenu();
    });
  });

  updateMenu();
})();
