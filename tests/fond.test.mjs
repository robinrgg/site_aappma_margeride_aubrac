import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fond = JSON.parse(await readFile('public/data/carte/fond.json', 'utf8'));
const territoire = JSON.parse(await readFile('territoire/carte/territoire.geojson', 'utf8'));
const points = territoire.features.flatMap((f) => f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2));
const [ouest, est] = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))];
const [sud, nord] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];

test('le fond de carte reste dans le territoire', () => {
  for (const [nom, ...morceaux] of fond.rivieres) {
    assert.ok(nom === -1 || fond.noms[nom], 'nom de rivière inconnu');
    for (const [rang, ...n] of morceaux) {
      assert.ok(rang >= 0 && rang <= 3);
      for (let i = 0, x = 0, y = 0; i < n.length; i += 2) {
        x += n[i];
        y += n[i + 1];
        assert.ok(x / 1e5 > ouest - 0.01 && x / 1e5 < est + 0.01 && y / 1e5 > sud - 0.01 && y / 1e5 < nord + 0.01);
      }
    }
  }
});

test('chaque bourg a un nom et une position', () => {
  assert.ok(fond.bourgs.length > 0);
  for (const b of fond.bourgs) assert.ok(b.nom && b.lon > ouest && b.lon < est && b.lat > sud && b.lat < nord);
});
