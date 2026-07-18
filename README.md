# Pokédex — PokéAPI v2

> 📌 Este proyecto fue creado a partir de un único prompt. La conversación que lo evidencia se encuentra aquí: [Conversación de evidencia](https://claude.ai/share/3cf8985e-dfe8-4c13-af5f-7bc63bca1f24). Cuando la conversación no muestra los archivos generados, también se adjunta una evidencia en formato PDF: [Documento PDF de evidencia](./screencapture-claude-ai-chat-f4b36137-dd16-4340-beea-e28db783cfb9-2026-07-17-18_51_42.pdf). Además, el prompt utilizado está guardado en [prompt.txt](./prompt.txt).
>
> 🌐 Demo en vivo: [pokedex-seven-bice-30.vercel.app](https://pokedex-seven-bice-30.vercel.app/)

Aplicación web tipo Pokédex que consume la [PokéAPI v2](https://pokeapi.co/docs/v2) para
mostrar un listado navegable de Pokémon, con búsqueda por nombre, filtro por tipo,
ordenamiento y una vista de detalle individual.

## Descripción del proyecto

La interfaz simula la carcasa roja de un Pokédex clásico: un "chasis" con luces
indicadoras que enmarca una "pantalla" donde vive todo el contenido dinámico
(listado, controles de búsqueda/filtro/orden, paginación y ficha de detalle).

Al cargar la aplicación se obtiene la primera página de Pokémon desde `GET /pokemon`.
Como esa respuesta solo trae `name` y `url`, se realiza una segunda petición por cada
resultado para obtener su imagen, id y tipos. Al seleccionar un Pokémon se navega a
`detail.html`, que vuelve a consultar la API (`GET /pokemon/{id o nombre}`) en lugar
de reutilizar los datos ya cargados en el listado.

## Tecnologías utilizadas

- HTML5
- CSS3 (sin frameworks de componentes; variables CSS propias)
- JavaScript puro (Vanilla JS, sin frameworks ni librerías)
- Bootstrap 5 (vía CDN) para utilidades de diseño responsive
- Google Fonts (vía CDN): `Press Start 2P`, `Rubik`, `Roboto Mono`
- PokéAPI v2 como fuente de datos

## Estructura del proyecto

```
/
│
├── index.html     # Pantalla de listado (búsqueda, filtros, orden, paginación)
├── detail.html     # Pantalla de detalle de un Pokémon
├── styles.css      # Estilos e identidad visual compartidos
├── api.js          # Toda la lógica de consumo de la PokéAPI (sin DOM)
├── app.js          # Lógica de interfaz: DOM, paginación, búsqueda, filtros,
│                    # orden y navegación (para index.html y detail.html)
└── README.md
```

### `api.js`
Contiene únicamente funciones de acceso a datos:
- `fetchPokemonList(limit, offset)` — listado paginado con detalle enriquecido.
- `fetchPokemonDetail(idOrName)` — detalle completo de un Pokémon.
- `searchPokemonByName(name)` — búsqueda puntual (devuelve `null` si no existe).
- `fetchPokemonByType(typeName)` — referencias de Pokémon de un tipo dado.
- `fetchPokemonSummaries(referencias)` — detalle resumido para un lote de referencias.
- `fetchAllTypes()` — lista de tipos disponibles para el filtro.

### `app.js`
Contiene la lógica de interfaz: renderizado del grid de tarjetas, manejo de
paginación, debounce de búsqueda (400ms), chips de filtro por tipo, el selector
de orden, y el enrutamiento simple entre `index.html` y `detail.html` según qué
elementos existan en el DOM de la página actual.

## Instrucciones para ejecutar la aplicación

Al ser un proyecto 100% estático (HTML/CSS/JS), basta con servirlo con cualquier
servidor local (abrir `index.html` directamente con doble clic puede fallar en
algunos navegadores por restricciones de `fetch` sobre `file://`).

**Opción 1 — Python:**
```bash
cd pokedex-app
python3 -m http.server 8000
```
Luego abre `http://localhost:8000` en el navegador.

**Opción 2 — Node.js (npx serve):**
```bash
cd pokedex-app
npx serve .
```

**Opción 3 — Extensión "Live Server" de VS Code:**
Abrir la carpeta del proyecto en VS Code y usar "Go Live" sobre `index.html`.

No requiere instalación de dependencias ni build: todo el código es JavaScript
puro cargado directamente por el navegador.

## Funcionalidades implementadas

- **Listado paginado** de Pokémon (`limit`/`offset`) con imagen, nombre y tipos
  en cada tarjeta.
- **Controles de paginación** (anterior / siguiente) con indicador de página actual.
- **Búsqueda por nombre** con debounce de 400ms; muestra "Pokémon no encontrado"
  sin romper el listado, y al limpiar el campo vuelve al listado paginado normal.
- **Filtro por tipo** (`GET /type/{nombre}`), con opción "Todos los tipos" para
  volver al listado general; la paginación se aplica sobre el resultado filtrado.
- **Ordenamiento** por ID o nombre (ascendente/descendente), aplicado en cliente
  sobre los datos ya cargados de la página actual, sin peticiones adicionales.
- **Pantalla de detalle** que realiza una nueva consulta a la API y muestra
  nombre, ID, imagen, altura, peso, tipos y habilidades.
- Diseño responsive con Bootstrap, estados de carga, error y vacío, y soporte
  de navegación por teclado en las tarjetas del listado.
