/**
 * Club colours: each club's own identity colour, picked by hand. They only ever appear as light at a crest, on the
 * side a bet backs. Never gold, amber or orange (gold is you, live and Now) and never green (green means it
 * happened): clubs whose colour is one of those, and black-and-white clubs, use the neutral light.
 * Keyed by the crest's file name.
 */
const NEUTRAL = null

const CLUB_COLOURS: Record<string, string | null> = {
  '1-fc-koln': '#e0202a', '1-fc-union-berlin': '#d4202a', '1-fsv-mainz-05': '#d0202e', 'ac-milan': '#d61f2c',
  'ac-monza': '#d8102e', 'acf-fiorentina': '#7a45b8', 'afc-bournemouth': '#d3202a', 'alanyaspor': NEUTRAL,
  'amed-sk': '#c8202f', 'arsenal-fc': '#e0202a', 'as-roma': '#a8173f', 'aston-villa': '#a3305f',
  'atalanta-bc': '#2477c9', 'athletic-bilbao': '#e0262b', 'atletico-de-madrid': '#d33a2c',
  'basaksehir-fk': '#3a64b8', 'bayer-04-leverkusen': '#e0202a', 'bayern-munich': '#d8102e', 'besiktas-jk': NEUTRAL,
  'bologna-fc-1909': '#b2203a', 'borussia-dortmund': NEUTRAL, 'borussia-monchengladbach': NEUTRAL,
  'brentford-fc': '#e0262b', 'brighton-hove-albion': '#2a72c9', 'ca-osasuna': '#c8202f',
  'cagliari-calcio': '#b91b36', 'caykur-rizespor': '#2a6cc0', 'celta-de-vigo': '#7fbbe8', 'chelsea-fc': '#2a4fc0',
  'como-1907': '#2f74c0', 'corum-fk': '#cc2b2e', 'coventry-city': '#6ab6e6', 'crystal-palace': '#3563bf',
  'deportivo-a-coruna': '#2f62bd', 'deportivo-alaves': '#2a58c4', 'eintracht-frankfurt': '#d8202a',
  'elche-cf': NEUTRAL, 'erzurumspor-fk': '#2a90d0', 'everton-fc': '#3559b0', 'eyupspor': '#7445b0',
  'fc-augsburg': '#c8202f', 'fc-barcelona': '#b0174f', 'fc-schalke-04': '#2a52b8', 'fenerbahce': '#3556b0',
  'frosinone-calcio': '#2a62c0', 'fulham-fc': NEUTRAL, 'galatasaray': '#c8162f', 'gaziantep-fk': '#d8203a',
  'genclerbirligi-ankara': '#d0202a', 'genoa-cfc': '#b51f30', 'getafe-cf': '#2a66bd', 'goztepe': '#d4262a',
  'hamburger-sv': '#2a62c0', 'hull-city': NEUTRAL, 'inter-milan': '#2d64d6', 'ipswich-town': '#3f6cb4',
  'juventus-fc': NEUTRAL, 'kasimpasa': '#2a58b8', 'kocaelispor': NEUTRAL, 'konyaspor': NEUTRAL,
  'leeds-united': '#2f5fb8', 'levante-ud': '#a8173f', 'liverpool-fc': '#d6202c', 'malaga-cf': '#2f7cc4',
  'manchester-city': '#6cabdd', 'manchester-united': '#d8202a', 'newcastle-united': NEUTRAL,
  'nottingham-forest': '#d0202e', 'parma-calcio-1913': '#3f5fb8', 'racing-santander': NEUTRAL,
  'rayo-vallecano': '#e0302a', 'rb-leipzig': '#d8203a', 'rcd-espanyol-barcelona': '#2a6cc8',
  'real-betis-balompie': NEUTRAL, 'real-madrid': NEUTRAL, 'real-sociedad': '#2a78c6', 'samsunspor': '#d0202a',
  'sc-freiburg': '#d0202a', 'sc-paderborn-07': '#2a5fb8', 'sevilla-fc': '#d0202e', 'ss-lazio': '#84c4ec',
  'ssc-napoli': '#2aa6e0', 'sunderland-afc': '#d8202c', 'sv-07-elversberg': NEUTRAL, 'sv-werder-bremen': NEUTRAL,
  'torino-fc': '#a52a2a', 'tottenham-hotspur': NEUTRAL, 'trabzonspor': '#a02448', 'tsg-1899-hoffenheim': '#2a66c8',
  'udinese-calcio': NEUTRAL, 'us-lecce': '#d3202e', 'us-sassuolo': NEUTRAL, 'valencia-cf': NEUTRAL,
  'venezia-fc': NEUTRAL, 'vfb-stuttgart': '#d8202a', 'villarreal-cf': '#2f68b0',
}

const keyOf = (crest: string) => crest.split('/').pop()?.replace(/\.[a-z]+$/, '') ?? ''

/** The club's light as a CSS colour: its own colour, or the neutral light. */
export function clubColour(crest: string): string {
  return CLUB_COLOURS[keyOf(crest)] ?? 'var(--neutral-club)'
}

/** Hue in degrees of a #rrggbb colour. */
export function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (d === 0) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

/** Every club colour on the list, for the check that none reads as gold or green. */
export const allClubColours = () => Object.values(CLUB_COLOURS).filter((c): c is string => c !== null)
