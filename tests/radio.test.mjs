import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildDriveline } from '../site/driveline.js';
import * as THREE from '../site/vendor/three/three.module.min.js';

const read = async (p) => JSON.parse(await readFile(new URL(`../site/data/${p}`, import.meta.url)));
const manual = await read('touareg-t1.json'),
  build = await read('builds/dapinitial-2006-v8.json');
const { root, parts } = buildDriveline(THREE);
root.updateMatrixWorld(true);
const box = (id) => new THREE.Box3().setFromObject(parts.get(id)),
  piece = (id, name) => {
    let found = null;
    parts.get(id).traverse((o) => {
      if (o.userData.piece === name) found = o;
    });
    return found;
  };

test('the owner has an Alpine iLX-107 where the factory radio was', () => {
  const change = build.changes.find((c) => c.id === 'carplay');
  assert.deepEqual([change.parts, change.replaces], [['radio-alpine'], ['radio']]);
  const [old, now] = [box('radio'), box('radio-alpine')].map((b) => b.getCenter(new THREE.Vector3()));
  assert.ok(old.distanceTo(now) < 15, 'in the same place');
  assert.match(manual.parts.find((p) => p.id === 'radio-alpine').about, /wireless/i);
});

test('its touch screen is 7 inches across, faces the seats and reads the right way', () => {
  const face = piece('radio-alpine', 'face'),
    { position, uv } = face.geometry.attributes,
    { wide, tall, screen } = face.userData.face;
  assert.ok(Math.abs(Math.hypot(screen.wide, screen.tall) / 25.4 - 7) < 0.1);
  assert.ok(screen.wide < wide && screen.tall < tall);
  assert.deepEqual([uv.getX(0), uv.getX(1)], [0, 1]);
  assert.ok(position.getX(0) > position.getX(1), 'its left edge is on the driver side');
});
