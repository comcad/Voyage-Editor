/** Which items are chairs, and the numbers for those of your own (used by the page and by the editor's server). */
export const isChair = (id) => Math.floor(id / 10000) === 301;
export const CHAIR_OWN = [3015000, 3019999];
