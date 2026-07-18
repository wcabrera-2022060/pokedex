/* =========================================================
   app.js
   Lógica principal de la aplicación: DOM, paginación,
   búsqueda, filtros, ordenamiento y navegación.
   Depende de las funciones expuestas en api.js.
========================================================= */

const TYPE_COLORS = {
  normal: "#A8A878", fire: "#F08030", water: "#6890F0", electric: "#F8D030",
  grass: "#78C850", ice: "#98D8D8", fighting: "#C03028", poison: "#A040A0",
  ground: "#E0C068", flying: "#A890F0", psychic: "#F85888", bug: "#A8B820",
  rock: "#B8A038", ghost: "#705898", dragon: "#7038F8", dark: "#705848",
  steel: "#B8B8D0", fairy: "#EE99AC",
};

const PAGE_SIZE = 20;

// Estado de la aplicación
const state = {
  offset: 0,
  totalCount: 0,
  currentTypeFilter: null, // null = todos los tipos
  typeFilteredRefs: [], // referencias {name, url} cuando hay filtro de tipo
  currentSort: "id-asc",
  currentPageItems: [], // Pokémon mostrados actualmente (para ordenar en cliente)
  searchTerm: "",
  isSearchActive: false,
};

// Referencias al DOM
const els = {};

document.addEventListener("DOMContentLoaded", () => {
  // app.js sirve tanto a index.html (listado) como a detail.html (detalle).
  // Se detecta la página actual según los elementos presentes en el DOM.
  if (document.getElementById("detailContainer")) {
    initDetailPage();
  } else if (document.getElementById("pokemonGrid")) {
    init();
  }
});

async function init() {
  els.grid = document.getElementById("pokemonGrid");
  els.searchInput = document.getElementById("searchInput");
  els.sortSelect = document.getElementById("sortSelect");
  els.typeChipBar = document.getElementById("typeChipBar");
  els.pager = document.getElementById("pager");
  els.prevBtn = document.getElementById("prevBtn");
  els.nextBtn = document.getElementById("nextBtn");
  els.pagerLabel = document.getElementById("pagerLabel");

  els.searchInput.addEventListener("input", debounce(onSearchInput, 400));
  els.sortSelect.addEventListener("change", onSortChange);
  els.prevBtn.addEventListener("click", () => changePage(-1));
  els.nextBtn.addEventListener("click", () => changePage(1));

  await loadTypeChips();
  await loadPage();
}

/* ---------- Debounce util ---------- */
function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* ---------- Carga de chips de tipo ---------- */
async function loadTypeChips() {
  try {
    const types = await fetchAllTypes();
    const allChip = makeTypeChip("Todos los tipos", null);
    els.typeChipBar.appendChild(allChip);
    types.forEach((type) => {
      els.typeChipBar.appendChild(makeTypeChip(type, type));
    });
    updateActiveChip();
  } catch (error) {
    console.error(error);
  }
}

function makeTypeChip(label, typeValue) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "type-chip";
  btn.textContent = label;
  btn.dataset.type = typeValue || "";
  btn.style.background = typeValue ? TYPE_COLORS[typeValue] || "#888" : "#555";
  btn.addEventListener("click", () => onTypeFilterChange(typeValue));
  return btn;
}

function updateActiveChip() {
  const chips = els.typeChipBar.querySelectorAll(".type-chip");
  chips.forEach((chip) => {
    const value = chip.dataset.type || null;
    chip.classList.toggle("active", value === state.currentTypeFilter);
  });
}

/* ---------- Manejo de filtro por tipo ---------- */
async function onTypeFilterChange(typeValue) {
  state.currentTypeFilter = typeValue;
  state.offset = 0;
  updateActiveChip();

  // Un filtro de tipo activo cancela una búsqueda en curso
  if (state.isSearchActive) {
    state.isSearchActive = false;
    els.searchInput.value = "";
  }

  if (typeValue) {
    setLoading();
    try {
      state.typeFilteredRefs = await fetchPokemonByType(typeValue);
      state.totalCount = state.typeFilteredRefs.length;
    } catch (error) {
      renderError("No se pudo cargar el tipo seleccionado.");
      return;
    }
  } else {
    state.typeFilteredRefs = [];
  }

  await loadPage();
}

/* ---------- Manejo de búsqueda ---------- */
async function onSearchInput(event) {
  const term = event.target.value.trim();
  state.searchTerm = term;

  if (term === "") {
    state.isSearchActive = false;
    els.pager.classList.remove("d-none");
    await loadPage();
    return;
  }

  state.isSearchActive = true;
  els.pager.classList.add("d-none");
  setLoading();

  const result = await searchPokemonByName(term);
  if (!result) {
    renderNotFound(term);
    return;
  }
  state.currentPageItems = [result];
  renderGrid([result]);
}

/* ---------- Manejo de orden ---------- */
function onSortChange(event) {
  state.currentSort = event.target.value;
  if (state.isSearchActive) return; // ordenar 1 resultado no aplica
  const sorted = sortItems(state.currentPageItems, state.currentSort);
  renderGrid(sorted);
}

function sortItems(items, sortKey) {
  const copy = [...items];
  switch (sortKey) {
    case "id-asc":
      return copy.sort((a, b) => a.id - b.id);
    case "id-desc":
      return copy.sort((a, b) => b.id - a.id);
    case "name-asc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "name-desc":
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    default:
      return copy;
  }
}

/* ---------- Paginación ---------- */
function changePage(direction) {
  const newOffset = state.offset + direction * PAGE_SIZE;
  if (newOffset < 0) return;
  if (newOffset >= state.totalCount) return;
  state.offset = newOffset;
  loadPage();
}

async function loadPage() {
  setLoading();
  try {
    let items;
    if (state.currentTypeFilter) {
      const pageRefs = state.typeFilteredRefs.slice(
        state.offset,
        state.offset + PAGE_SIZE
      );
      items = await fetchPokemonSummaries(pageRefs);
    } else {
      const data = await fetchPokemonList(PAGE_SIZE, state.offset);
      state.totalCount = data.count;
      items = data.results;
    }
    state.currentPageItems = items;
    const sorted = sortItems(items, state.currentSort);
    renderGrid(sorted);
    updatePagerUI();
  } catch (error) {
    console.error(error);
    renderError("No se pudo cargar el listado de Pokémon. Intenta de nuevo.");
  }
}

function updatePagerUI() {
  const currentPageNum = Math.floor(state.offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(state.totalCount / PAGE_SIZE));
  els.pagerLabel.textContent = `Página ${currentPageNum} / ${totalPages}`;
  els.prevBtn.disabled = state.offset === 0;
  els.nextBtn.disabled = state.offset + PAGE_SIZE >= state.totalCount;
}

/* ---------- Render ---------- */
function setLoading() {
  els.grid.innerHTML = `
    <div class="loading-wrap">
      <span class="loading-dot"></span><span class="loading-dot"></span><span class="loading-dot"></span>
      <p class="mt-2">Cargando Pokémon…</p>
    </div>`;
}

function renderError(message) {
  els.grid.innerHTML = `<div class="error-state">⚠️ ${message}</div>`;
}

function renderNotFound(term) {
  els.grid.innerHTML = `<div class="empty-state">Pokémon no encontrado para "<strong>${escapeHtml(
    term
  )}</strong>". Intenta con otro nombre.</div>`;
}

function renderGrid(items) {
  if (!items || items.length === 0) {
    els.grid.innerHTML = `<div class="empty-state">No hay Pokémon para mostrar.</div>`;
    return;
  }

  els.grid.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "poke-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute(
      "aria-label",
      `Ver detalle de ${item.name}`
    );

    const typesHtml = item.types
      .map(
        (type) =>
          `<span class="type-badge" style="background:${
            TYPE_COLORS[type] || "#888"
          }">${type}</span>`
      )
      .join("");

    card.innerHTML = `
      <span class="poke-id">#${String(item.id).padStart(3, "0")}</span>
      <img src="${item.image}" alt="${item.name}" loading="lazy" />
      <p class="poke-name">${item.name}</p>
      <div class="poke-types">${typesHtml}</div>
    `;

    const goToDetail = () => {
      window.location.href = `detail.html?name=${encodeURIComponent(
        item.name
      )}`;
    };
    card.addEventListener("click", goToDetail);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        goToDetail();
      }
    });

    els.grid.appendChild(card);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/* =========================================================
   Lógica de la pantalla de detalle (detail.html)
   Siempre realiza una nueva consulta a la API, sin reutilizar
   datos del listado.
========================================================= */

async function initDetailPage() {
  const container = document.getElementById("detailContainer");
  const backBtn = document.getElementById("backBtn");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      window.location.href = "index.html";
    });
  }

  const params = new URLSearchParams(window.location.search);
  const idOrName = params.get("name") || params.get("id");

  if (!idOrName) {
    container.innerHTML = `<div class="error-state">No se especificó ningún Pokémon.</div>`;
    return;
  }

  container.innerHTML = `
    <div class="loading-wrap">
      <span class="loading-dot"></span><span class="loading-dot"></span><span class="loading-dot"></span>
      <p class="mt-2">Cargando detalle…</p>
    </div>`;

  try {
    const pokemon = await fetchPokemonDetail(idOrName);
    renderDetail(container, pokemon);
  } catch (error) {
    console.error(error);
    container.innerHTML = `<div class="error-state">⚠️ No se pudo cargar el detalle de "${escapeHtml(
      idOrName
    )}".</div>`;
  }
}

function renderDetail(container, pokemon) {
  const typesHtml = pokemon.types
    .map(
      (type) =>
        `<span class="type-badge" style="background:${
          TYPE_COLORS[type] || "#888"
        }">${type}</span>`
    )
    .join("");

  const abilitiesHtml = pokemon.abilities
    .map((ability) => `<li>${ability.replace(/-/g, " ")}</li>`)
    .join("");

  container.innerHTML = `
    <div class="detail-header">
      <img src="${pokemon.image}" alt="${pokemon.name}" />
      <p class="detail-id">#${String(pokemon.id).padStart(3, "0")}</p>
      <h2 class="detail-name">${pokemon.name}</h2>
      <div class="poke-types">${typesHtml}</div>
    </div>

    <div class="stat-grid">
      <div class="stat-box">
        <div class="stat-label">Altura</div>
        <div class="stat-value">${(pokemon.height / 10).toFixed(1)} m</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Peso</div>
        <div class="stat-value">${(pokemon.weight / 10).toFixed(1)} kg</div>
      </div>
    </div>

    <div class="stat-box mt-3">
      <div class="stat-label">Habilidades</div>
      <ul class="abilities-list">${abilitiesHtml}</ul>
    </div>
  `;
}
