/* =========================================================
   api.js
   Toda la lógica de consumo de la PokéAPI v2.
   Este archivo NO debe manipular el DOM.
========================================================= */

const API_BASE_URL = "https://pokeapi.co/api/v2";

/**
 * Obtiene un listado paginado de Pokémon.
 * Realiza la petición inicial a /pokemon y luego una petición
 * adicional por cada resultado para obtener id, imagen y tipos.
 * @param {number} limit  Cantidad de resultados por página
 * @param {number} offset Posición inicial
 * @returns {Promise<{count:number, next:string|null, previous:string|null, results:Array}>}
 */
async function fetchPokemonList(limit, offset) {
  const listResponse = await fetch(
    `${API_BASE_URL}/pokemon?limit=${limit}&offset=${offset}`
  );
  if (!listResponse.ok) {
    throw new Error(`Error al obtener el listado (${listResponse.status})`);
  }
  const listData = await listResponse.json();

  const detailedResults = await Promise.all(
    listData.results.map(async (entry) => {
      const detail = await fetchFromUrl(entry.url);
      return normalizePokemonSummary(detail);
    })
  );

  return {
    count: listData.count,
    next: listData.next,
    previous: listData.previous,
    results: detailedResults,
  };
}

/**
 * Obtiene la información detallada de un Pokémon por id o nombre.
 * @param {string|number} idOrName
 * @returns {Promise<object>} Detalle completo normalizado
 */
async function fetchPokemonDetail(idOrName) {
  const normalized = String(idOrName).toLowerCase().trim();
  const response = await fetch(`${API_BASE_URL}/pokemon/${normalized}`);
  if (!response.ok) {
    throw new Error("Pokémon no encontrado");
  }
  const data = await response.json();
  return normalizePokemonDetail(data);
}

/**
 * Busca un Pokémon por nombre exacto (usado por la barra de búsqueda).
 * Devuelve null si no se encuentra en lugar de lanzar un error,
 * para que la interfaz pueda mostrar "Pokémon no encontrado".
 * @param {string} name
 * @returns {Promise<object|null>}
 */
async function searchPokemonByName(name) {
  const normalized = name.toLowerCase().trim();
  try {
    const response = await fetch(`${API_BASE_URL}/pokemon/${normalized}`);
    if (!response.ok) return null;
    const data = await response.json();
    return normalizePokemonSummary(data);
  } catch (error) {
    return null;
  }
}

/**
 * Obtiene la lista completa de nombres de Pokémon que pertenecen
 * a un tipo específico.
 * @param {string} typeName
 * @returns {Promise<Array<{name:string, url:string}>>}
 */
async function fetchPokemonByType(typeName) {
  const response = await fetch(`${API_BASE_URL}/type/${typeName}`);
  if (!response.ok) {
    throw new Error(`Error al obtener el tipo ${typeName}`);
  }
  const data = await response.json();
  return data.pokemon.map((entry) => entry.pokemon);
}

/**
 * Obtiene los detalles resumidos (id, imagen, tipos) de una lista
 * de referencias {name, url}. Se usa para paginar en cliente los
 * resultados filtrados por tipo.
 * @param {Array<{name:string, url:string}>} references
 * @returns {Promise<Array<object>>}
 */
async function fetchPokemonSummaries(references) {
  const results = await Promise.all(
    references.map(async (ref) => {
      const detail = await fetchFromUrl(ref.url);
      return normalizePokemonSummary(detail);
    })
  );
  return results;
}

/**
 * Obtiene el listado de todos los tipos disponibles (para el filtro).
 * @returns {Promise<Array<string>>}
 */
async function fetchAllTypes() {
  const response = await fetch(`${API_BASE_URL}/type`);
  if (!response.ok) {
    throw new Error("Error al obtener los tipos");
  }
  const data = await response.json();
  // Se excluyen tipos internos que no aplican a Pokémon jugables
  const excluded = ["unknown", "shadow"];
  return data.results
    .map((t) => t.name)
    .filter((name) => !excluded.includes(name));
}

/* ---------- Helpers internos ---------- */

async function fetchFromUrl(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Error en la petición a ${url}`);
  }
  return response.json();
}

function normalizePokemonSummary(data) {
  return {
    id: data.id,
    name: data.name,
    image:
      data.sprites?.other?.["official-artwork"]?.front_default ||
      data.sprites?.front_default ||
      "",
    types: data.types.map((t) => t.type.name),
  };
}

function normalizePokemonDetail(data) {
  return {
    id: data.id,
    name: data.name,
    image:
      data.sprites?.other?.["official-artwork"]?.front_default ||
      data.sprites?.front_default ||
      "",
    height: data.height, // decímetros
    weight: data.weight, // hectogramos
    types: data.types.map((t) => t.type.name),
    abilities: data.abilities.map((a) => a.ability.name),
  };
}
