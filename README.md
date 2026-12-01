# GAIA Studio · sitio con oficina 3D interactiva

**En vivo:** [gaiastudio.com.co](https://gaiastudio.com.co)

> Repositorio vitrina. El código del sitio es privado; aquí hay capturas, la arquitectura y fragmentos
> seleccionados, sin llaves.

<img src="capturas/oficina-3d.png" width="780" alt="Portada de gaiastudio.com.co: oficina 3D sobre El Morro de Santa Marta">

## La idea

En vez de una portada de agencia con fotos de banco, la página de GAIA Studio abre con una **oficina 3D
en vivo**: una casa sobre El Morro de Santa Marta con 19 agentes repartidos en seis áreas (Páginas y
Herramientas, Seguimiento de Clientes, Video y Guiones, Campañas, Piezas Gráficas, y Estrategia y
Calidad). Se puede girar, entrar a cada sala, tocar a un agente para ver en qué está y darle una orden.
Debajo vienen servicios, cómo trabajamos, la billetera GAIA, portafolio, juegos y contacto por WhatsApp.

## Qué tiene

- **Escena 3D** con React Three Fiber: la luz cambia con la hora real (alba, día, ocaso, noche), clima,
  controles táctiles y calidad que se ajusta sola al equipo.
- **Agentes con «cerebro»**: cada orden se clasifica por riesgo, se decide si se delega y a qué área, y lo
  delicado espera la aprobación del director. Filtra frases típicas de inyección de instrucciones antes
  de que lleguen al modelo. Con una clave de Anthropic responde un modelo de Claude; sin ella, frases guardadas.
- **Plugin de WordPress** propio: la oficina va en la portada con un shortcode y el administrador edita
  agentes, textos, servicios, precios, portafolio y cotizaciones en PDF sin tocar código.
- **Publicación segura** por SSH: el script arma el plugin, muestra qué cambia, pide un código de
  confirmación, respalda el servidor, sube, purga la caché, verifica y, si algo falla, restaura solo.

<img src="capturas/oficina-3d-movil.png" width="260" alt="La oficina 3D en el celular">

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    O["Oficina 3D<br/>React 19 + three.js + R3F"]
    S["Secciones del sitio<br/>servicios, billetera, contacto"]
  end
  subgraph Hostinger
    WP["WordPress<br/>plugin gaia-studio-oficina"]
    API["API Puntos GAIA<br/>(PHP)"]
  end
  O -- "shortcode [gaia_oficina]" --- WP
  WP -- "agentes, textos, precios (REST)" --> O
  O -- "orden a un agente" --> C["Cerebro<br/>riesgo · delegación · aprobación"]
  C -- "opcional" --> AN["Claude (Anthropic API)"]
  S -- "billetera" --> API
  DEV["npm run publicar<br/>respaldo → subir → verificar"] -- SSH --> WP
```

## Código seleccionado

| Archivo | Qué muestra |
|---|---|
| [`codigo/publicar-extracto.mjs`](codigo/publicar-extracto.mjs) | El inicio del script de publicación por SSH con respaldo, confirmación y vuelta atrás. |

## Créditos

La oficina 3D y el «cerebro» de los agentes parten de **la Oficina de Jules, de Elkis Dev**
(`@elkis.dev`, licencia MIT). GAIA Studio la adaptó a su marca y a su negocio (manual de marca, la casa
sobre El Morro, sus agentes y áreas, textos y precios), la conectó con la billetera GAIA y la publica
como su sitio en WordPress. Las texturas son de [Poly Haven](https://polyhaven.com) (CC0).

## Tecnologías

`React 19` · `TypeScript` · `three.js` · `React Three Fiber` · `drei` · `Vite` · `WordPress (plugin PHP)` ·
`Node.js` · `SSH` · `Anthropic API (opcional)` · `Hostinger`

---

**English summary:** The GAIA Studio website opens with a live, interactive 3D office (React Three
Fiber) set on El Morro in Santa Marta, where 19 AI agents work across six departments; visitors can
orbit, enter rooms and give agents orders, which are risk-scored and wait for the director's approval
when sensitive. It ships as a custom WordPress plugin editable from wp-admin, deployed over SSH with
automatic backup and rollback. Built on top of Elkis Dev's MIT-licensed "Oficina de Jules". Live at
[gaiastudio.com.co](https://gaiastudio.com.co).
