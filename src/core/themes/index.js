import { office } from './office.js'
import { mart } from './mart.js'
import { cafe } from './cafe.js'
import { depot } from './depot.js'
import { tet } from './tet.js'
import { school } from './school.js'
import { home } from './home.js'
import { beach } from './beach.js'
import { addLanes } from './lanes.js'
export const THEMES = { office, mart, cafe, depot, tet, school, home, beach }
for (const th of Object.values(THEMES)) addLanes(th)
export const THEME_IDS = Object.keys(THEMES)
