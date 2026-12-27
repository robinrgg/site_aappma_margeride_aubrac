import test from 'node:test';
import assert from 'node:assert/strict';
import { avancer, chemin, confluence, distance, graphe, inserer, plusProche } from '../scripts/data/reseau.mjs';

// Rivière dessinée du sud vers le nord (aval), en deux morceaux, avec un affluent.
const riviere = graphe([
  [[3, 44], [3, 44.01], [3, 44.02]],
  [[3, 44.02], [3, 44.03]],
]);
const affluent = graphe([[[3.02, 44.01], [3.01, 44.015], [3, 44.02]]]);
const long = (l) => l.slice(1).reduce((s, p, i) => s + distance(l[i], p), 0);

test('la source et l’exutoire suivent le sens de l’écoulement', () => {
  assert.deepEqual(riviere.points.get(riviere.source), [3, 44]);
  assert.deepEqual(riviere.points.get(riviere.exutoire), [3, 44.03]);
});

test('avancer respecte la longueur et le sens', () => {
  const { noeud } = plusProche(riviere, [3.0001, 44.01]);
  const aval = avancer(riviere, noeud, 500);
  const amont = avancer(riviere, noeud, -500);
  assert.ok(Math.abs(long(aval) - 500) < 1);
  assert.ok(aval.at(-1)[1] > 44.01);
  assert.ok(amont.at(-1)[1] < 44.01);
});

test('la confluence est trouvée depuis les deux cours d’eau', () => {
  assert.deepEqual(riviere.points.get(confluence(riviere, affluent).noeud), [3, 44.02]);
  assert.deepEqual(affluent.points.get(confluence(affluent, riviere).noeud), [3, 44.02]);
});

test('chemin relie deux limites à travers les morceaux', () => {
  assert.equal(chemin(riviere, riviere.source, riviere.exutoire).length, 4);
});

test('à une bifurcation, le bras principal est suivi même s’il est plus long', () => {
  const principal = [[3, 44], [3.002, 44.005], [3, 44.01]];
  const secondaire = [[3, 44], [3, 44.01]];
  const suite = [[3, 44.01], [3, 44.02]];
  assert.equal(chemin(graphe([principal, secondaire, suite]), '3.000000,44.000000', '3.000000,44.020000').length, 3);
  const pese = graphe([principal, secondaire, suite], [1, 4.8, 1]);
  assert.deepEqual(chemin(pese, '3.000000,44.000000', '3.000000,44.020000')[1], [3.002, 44.005]);
});

test('une limite entre deux sommets est placée au mètre près', () => {
  const ligne = [[3, 44], [3, 44.01]];
  inserer([ligne], [3.0001, 44.004]);
  assert.equal(ligne.length, 3);
  assert.ok(distance(ligne[1], [3, 44.004]) < 1);
});
