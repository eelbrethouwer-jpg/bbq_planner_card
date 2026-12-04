/* Verzonnen "oude" opslag (FIXTURES; geen echte persoonsgegevens): recepten, reviews en een planning met een oudere vorm (zonder recentere optionele velden). */
export const recepten = [
  {name: 'TESTRECEPT Oud Spareribs', category: 'varken', method: 'indirect', grate: 'rvs', kamado: 'large', cook: 240, rest: 15, core: '92', grill: 125, notes: 'oud recept', recipeIngredients: '1 kg ribs\n2 el rub', recipeSource: '', updatedAt: '2026-10-01T10:00:00.000Z', onbekendVeld: 'moet blijven bestaan of netjes verdwijnen zonder crash'},
  {name: 'TESTRECEPT Oud Zalm', category: 'vis', method: 'indirect', grate: 'rvs', kamado: 'small', cook: 25, rest: 0, core: '52', grill: 160, notes: '', updatedAt: '2026-10-02T10:00:00.000Z'},
];
export const reviews = [
  {id: 'rev-1', name: 'TESTRECEPT Oud Spareribs', rating: 4, actualMinutes: 250, notes: 'testreview een', createdAt: '2026-10-05T18:00:00.000Z'},
  {id: 'rev-2', name: 'TESTRECEPT Oud Spareribs', rating: 5, actualMinutes: 236, notes: 'testreview twee', createdAt: '2026-10-20T18:00:00.000Z'},
];
export const verwijderd = [{name: 'TESTRECEPT Verwijderd', updatedAt: '2026-10-10T10:00:00.000Z'}];
export const planOud = {
  date: '2026-11-16', dateMode: 'manual', equipment: {large: [], small: []}, mealTime: '19:00', availableFrom: '08:00', preheatLarge: 30, preheatSmall: 25,
  smart: {enabled: true, mode: 'fixed'},
  dishes: [{id: 'oud-1', name: 'TESTRECEPT Oud Spareribs', category: 'varken', method: 'indirect', kamado: 'large', cook: 240, rest: 15, core: '92', grill: 125, mode: 'auto', fixedStart: '17:30', phase: 'waiting', startedAt: null, restAt: null, doneAt: null}]
};
