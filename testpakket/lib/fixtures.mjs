/* Verzonnen gerechten en planningen (FIXTURES; geen echte gebruikersdata). De vorm is die van de bestaande opslag (kamado-bereidingsplanner-v1). */
let n = 0;
export const dish = (o = {}) => ({
  id: o.id ?? 'tp-gerecht-' + (++n), name: 'TESTGERECHT', category: 'rund', method: 'indirect', grate: 'rvs', grate2: 'cast', phase2Temp: 180, phase2Minutes: 6, transitionMins: 0,
  kamado: 'large', cook: 60, rest: 0, core: '', grill: 120, mode: 'auto', fixedStart: '17:30', notes: '', recipeIngredients: '', recipePrep: '', recipeCook: '', recipeRest: '', recipeSlice: '',
  recipeSteps: [], recipeSource: '', photo: '', coachStep: 0, serveSlot: 'main', v46BasePeople: 0, v46TimerEndsAt: 0, prepTasks: [], meater: 'none', phase: 'waiting', startedAt: null, restAt: null, doneAt: null, ...o
});
export const plan = (o = {}) => ({
  date: '2026-11-16', dateMode: 'manual', equipment: {large: [], small: []}, mealTime: '19:00', availableFrom: '08:00', preheatLarge: 30, preheatSmall: 25,
  smart: {enabled: true, mode: 'fixed'}, dishes: [], v46Done: {}, v5Actual: {}, v46MultiServe: false, ...o
});
