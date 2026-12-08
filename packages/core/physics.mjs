// Numerical routines, independent of DOM, storage, presentation and network.
export const MODEL = Object.freeze({
  id: 'free-field-point-source',
  version: '1.0.0',
  label: 'Ideale puntbron in een vrij veld',
  formula: 'Lp(r) = Lp(1 m) − 20 log10(r / 1 m)',
  referenceDistanceM: 1,
  source: 'https://www.fhwa.dot.gov/ENVIRonment/noise/measurement/handbook.cfm',
  secondarySource: 'https://www.osha.gov/otm/section-3-health-hazards/chapter-5',
  assumptions: 'Omnidirectionele ideale puntbron, vrije driedimensionale verspreiding, geen obstakels, reflecties, bodem- of luchtabsorptie. Referentieniveau moet representatief zijn voor het verre veld. Een afstand van 1 m garandeert in de werkelijkheid geen verre veld.',
  verification: 'Analytische referentietests; geen empirische validatie.'
});
export const GRID = Object.freeze({ widthM: 12, heightM: 8 });
export function distanceM(a, b) {
  if (![a?.x, a?.y, b?.x, b?.y].every(Number.isFinite)) throw new TypeError('Ongeldige positie');
  return Math.hypot(a.x - b.x, a.y - b.y);
}
export function pointLevel(referenceDb, radiusM) {
  if (!Number.isFinite(referenceDb) || !Number.isFinite(radiusM) || radiusM < MODEL.referenceDistanceM) return null;
  const attenuationDb = 20 * Math.log10(radiusM / MODEL.referenceDistanceM);
  const levelDb = referenceDb - attenuationDb;
  if (!Number.isFinite(levelDb)) return null;
  return { distanceM: radiusM, attenuationDb, levelDb, modelId: MODEL.id, modelVersion: MODEL.version };
}
export function evaluateScene(scene) {
  const d = distanceM(scene.source, scene.receiver);
  return { distanceM: d, result: pointLevel(scene.referenceDb, d) };
}
