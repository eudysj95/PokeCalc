// PokeCalc — Spanish display strings (es)
// Move/nature/type names are the official Spanish translations from
// Pokémon Showdown's data/text/es (same source as the official games).
// Internal IDs and data files stay in English — this module only
// translates for display and search.

// ── Move names (EN → ES) ────────────────────────────────────────────────────

export const MOVES_ES: Record<string, string> = {
  "Air Slash": "Tajo Aéreo",
  "Aura Sphere": "Esfera Aural",
  "Blizzard": "Ventisca",
  "Body Slam": "Golpe Cuerpo",
  "Brave Bird": "Pájaro Osado",
  "Bubble Beam": "Rayo Burbuja",
  "Bullet Punch": "Puño Bala",
  "Close Combat": "A Bocajarro",
  "Confusion": "Confusión",
  "Crunch": "Triturar",
  "Dragon Claw": "Garra Dragón",
  "Dragon Pulse": "Pulso Dragón",
  "Earthquake": "Terremoto",
  "Earthquake ★": "Terremoto",
  "Ember": "Ascuas",
  "Extreme Speed": "Velocidad Extrema",
  "Fire Blast": "Llamarada",
  "Fire Punch": "Puño Fuego",
  "Flame Charge": "Nitrocarga",
  "Flame Wheel": "Rueda Fuego",
  "Flamethrower": "Lanzallamas",
  "Flamethrower ★": "Lanzallamas",
  "Flare Blitz": "Envite Ígneo",
  "Giga Impact": "Gigaimpacto",
  "Hammer Arm": "Machada",
  "Heavy Slam": "Cuerpo Pesado",
  "Hurricane": "Vendaval",
  "Hydro Pump": "Hidrobomba",
  "Hypnosis": "Hipnosis",
  "Ice Beam": "Rayo Hielo",
  "Ice Beam ★": "Rayo Hielo",
  "Ice Punch": "Puño Hielo",
  "Ice Shard": "Esquirla Helada",
  "Iron Head": "Cabeza de Hierro",
  "Iron Tail": "Cola Férrea",
  "Karate Chop": "Golpe Kárate",
  "Last Resort": "Última Baza",
  "Leaf Blade": "Hoja Aguda",
  "Leech Seed": "Drenadoras",
  "Low Kick": "Patada Baja",
  "Megahorn": "Megacuerno",
  "Meteor Mash": "Puño Meteoro",
  "Meteor Mash ★": "Puño Meteoro",
  "Nasty Plot": "Maquinación",
  "Night Shade": "Tinieblas",
  "Night Slash": "Tajo Umbrío",
  "Outrage": "Enfado",
  "Outrage ★": "Enfado",
  "Poison Jab": "Puya Nociva",
  "Poison Powder": "Polvo Veneno",
  "Psychic": "Psíquico",
  "Psychic ★": "Psíquico",
  "Pursuit": "Persecución",
  "Razor Leaf": "Hoja Afilada",
  "Rest": "Descanso",
  "Rock Blast": "Pedrada",
  "Rock Slide": "Avalancha",
  "Scratch": "Arañazo",
  "Shadow Ball": "Bola Sombra",
  "Skull Bash": "Cabezazo",
  "Sleep Powder": "Somnífero",
  "Solar Beam": "Rayo Solar",
  "Surf": "Surf",
  "Surf ★": "Surf",
  "Swords Dance": "Danza Espada",
  "Thunder": "Trueno",
  "Thunder Punch": "Puño Trueno",
  "Thunder Shock": "Impactrueno",
  "Thunderbolt": "Rayo",
  "Thunderbolt ★": "Rayo",
  "Toxic": "Tóxico",
  "Vine Whip": "Látigo Cepa",
  "Water Gun": "Pistola Agua",
  "Waterfall": "Cascada",
};

// ── Nature names (internal key → ES display) ───────────────────────────────

export const NATURES_ES: Record<string, string> = {
  hardy: "Fuerte",
  lonely: "Huraña",
  adamant: "Firme",
  naughty: "Pícara",
  bold: "Osada",
  docile: "Dócil",
  impish: "Agitada",
  lax: "Floja",
  timid: "Miedosa",
  hasty: "Activa",
  serious: "Seria",
  jolly: "Alegre",
  naive: "Ingenua",
  modest: "Modesta",
  mild: "Afable",
  quiet: "Mansa",
  bashful: "Tímida",
  rash: "Alocada",
  relaxed: "Plácida",
  sassy: "Grosera",
  careful: "Cauta",
  quirky: "Rara",
  brave: "Audaz",
  calm: "Serena",
  gentle: "Amable",
};

// ── Type names (internal key → ES display) ──────────────────────────────────

export const TYPES_ES: Record<string, string> = {
  NORMAL: "Normal",
  FIRE: "Fuego",
  WATER: "Agua",
  ELECTRIC: "Eléctrico",
  GRASS: "Planta",
  ICE: "Hielo",
  FIGHTING: "Lucha",
  POISON: "Veneno",
  GROUND: "Tierra",
  FLYING: "Volador",
  PSYCHIC: "Psíquico",
  BUG: "Bicho",
  ROCK: "Roca",
  GHOST: "Fantasma",
  DRAGON: "Dragón",
  DARK: "Siniestro",
  STEEL: "Acero",
};

// ── Move categories ─────────────────────────────────────────────────────────

export const CATEGORIES_ES: Record<string, string> = {
  physical: 'físico',
  special: 'especial',
  status: 'estado',
};

// ── UI strings ──────────────────────────────────────────────────────────────

export const UI = {
  tabs: {
    calculator: 'Calculadora',
    sets: 'Guardados',
    history: 'Historial',
    settings: 'Ajustes',
  },
  calculator: {
    attacker: 'Atacante',
    defender: 'Defensor',
    move: 'Movimiento',
    searchAttacker: 'Buscar Pokémon...',
    searchDefender: 'Buscar Pokémon...',
    searchMove: 'Buscar movimiento...',
    tapToChange: 'Toca para cambiar',
    emptyResult: 'Selecciona Pokémon y un movimiento para ver el daño',
  },
  result: {
    damage: 'de daño',
    koChance: 'Prob. de KO',
    allRolls: 'Todos los dados',
    noEffect: 'Sin efecto',
  },
  stats: {
    nature: 'Naturaleza',
    item: 'Objeto',
    ability: 'Habilidad',
    itemPlaceholder: 'Life Orb',
    abilityPlaceholder: 'Sand Veil',
    level: 'Nv',
  },
  sets: {
    empty: 'Aún no hay sets guardados',
    emptyHint: 'Guarda un cálculo desde la pestaña Calculadora',
    deleteTitle: 'Eliminar set',
    deleteMessage: '¿Eliminar "{name}"?',
    cancel: 'Cancelar',
    delete: 'Eliminar',
  },
  history: {
    empty: 'Sin historial de cálculos',
    emptyHint: 'Los cálculos aparecerán aquí automáticamente',
    clearAll: 'Borrar todo',
    clearTitle: 'Borrar historial',
    clearMessage: '¿Eliminar todo el historial de cálculos?',
    deleteEntry: 'Eliminar entrada',
    deleteMessage: '¿Eliminar este cálculo?',
    confirmClear: 'Borrar todo',
  },
  settings: {
    loading: 'Cargando...',
    overlaySection: 'Overlay',
    floatingOverlay: 'Ventana flotante',
    floatingOverlayDesc: 'Muestra la calculadora sobre otras apps (requiere permiso)',
    overlayAndroidOnly: 'El overlay solo está disponible en Android',
    overlayKillSwitch: 'El overlay está desactivado por el desarrollador.',
    overlayNoPermission:
      'Permiso de overlay no otorgado. Activa el interruptor para abrir los ajustes del sistema.',
    overlayPermissionTitle: 'Permiso de overlay',
    overlayPermissionMessage:
      'PokeCalc necesita el permiso "Mostrar sobre otras apps" para mostrar la calculadora flotante. Actívalo en los ajustes del sistema e inténtalo de nuevo.',
    exportSection: 'Exportar',
    exportPaste: 'Exportar a formato Smogon',
    exportPasteDesc: 'Copia tu set como texto Smogon',
    importPaste: 'Importar formato Smogon',
    importPasteDesc: 'Pega un set de Smogon para llenar la calculadora',
    exportUnavailable:
      'La exportación a formato Smogon estará disponible en una actualización futura.',
    importUnavailable:
      'La importación desde formato Smogon estará disponible en una actualización futura.',
    ok: 'Aceptar',
    adsSection: 'Publicidad',
    showAds: 'Mostrar publicidad',
    showAdsDesc: 'Ayuda al desarrollo con publicidad banner e interstitial',
    adsDisabled: 'La publicidad está desactivada para pruebas.',
    aboutSection: 'Acerca de',
    aboutDescription: 'Calculadora de daño para PokeMMO — v1.0.0',
  },
  overlay: {
    open: 'Abrir',
    title: 'PokeCalc',
  },
};

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Translate a move name for display (falls back to English). */
export function trMove(name: string): string {
  return MOVES_ES[name] ?? name;
}

/** Translate a nature key for display (falls back to English). */
export function trNature(nature: string): string {
  return NATURES_ES[nature] ?? nature.charAt(0).toUpperCase() + nature.slice(1);
}

/** Translate a type key (e.g. FIRE) for display (falls back to English). */
export function trType(type: string): string {
  return TYPES_ES[type] ?? type;
}

/** Translate a move category (physical/special/status) for display. */
export function trCategory(category: string): string {
  return CATEGORIES_ES[category] ?? category;
}

/**
 * Translate move names and common phrases inside an engine-generated
 * description (e.g. "Garchomp Earthquake vs. Heatran").
 * Longer names are replaced first to avoid partial matches.
 */
export function trDescription(description: string): string {
  let out = description;
  const entries = Object.entries(MOVES_ES).sort((a, b) => b[0].length - a[0].length);
  for (const [en, es] of entries) {
    if (out.includes(en)) {
      out = out.split(en).join(es);
    }
  }
  out = out.replace('has no effect on', 'no hace efecto en');
  out = out.replace('Unknown Pokemon', 'Pokemon desconocido');
  out = out.replace('Unknown move', 'Movimiento desconocido');
  return out;
}
