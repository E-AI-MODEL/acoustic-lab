import { GRID, MODEL, evaluateScene } from './physics.mjs';
export const PROJECT_VERSION = 1;
export const STORAGE_KEY = 'eai.acoustic-lab.project.v1';
export function defaultScene() {
  return { source: { x: 2, y: 4 }, receiver: { x: 6, y: 4 }, referenceDb: 80 };
}
export function defaultProject() {
  return { schemaVersion: PROJECT_VERSION, modelId: MODEL.id, modelVersion: MODEL.version, scene: defaultScene(), baseline: null };
}
function bounded(value, max, min = 0) { return Number.isFinite(value) && value >= min && value <= max; }
function cleanPoint(point) {
  if (!bounded(point?.x, GRID.widthM) || !bounded(point?.y, GRID.heightM)) throw new Error('Positie ligt buiten het onderzoeksveld.');
  return { x: point.x, y: point.y };
}
export function validateScene(scene) {
  if (!bounded(scene?.referenceDb, 120, 0)) throw new Error('Referentieniveau moet tussen 0 en 120 dB liggen.');
  return { source: cleanPoint(scene.source), receiver: cleanPoint(scene.receiver), referenceDb: scene.referenceDb };
}
export function validateProject(project) {
  if (project?.schemaVersion !== PROJECT_VERSION || project.modelId !== MODEL.id || project.modelVersion !== MODEL.version) throw new Error('Projectversie of rekenmodel wordt niet ondersteund.');
  return { schemaVersion: PROJECT_VERSION, modelId: MODEL.id, modelVersion: MODEL.version, scene: validateScene(project.scene), baseline: project.baseline === null ? null : validateScene(project.baseline) };
}
export function captureBaseline(project) {
  const p = validateProject(project);
  if (!evaluateScene(p.scene).result) throw new Error('Plaats het meetpunt minimaal 1 m van de bron.');
  return { ...p, baseline: validateScene(p.scene) };
}
export function compare(project) {
  const p = validateProject(project);
  const current = evaluateScene(p.scene);
  const baseline = p.baseline ? evaluateScene(p.baseline) : null;
  return { current, baseline, deltaDb: current.result && baseline?.result ? current.result.levelDb - baseline.result.levelDb : null };
}
export function parseProject(text) {
  if (typeof text !== 'string' || text.length > 100000) throw new Error('Projectbestand is te groot.');
  return validateProject(JSON.parse(text));
}
