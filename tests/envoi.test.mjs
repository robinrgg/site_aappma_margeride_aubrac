// Essaie public/api/envoi.php avec le vrai PHP et un faux « sendmail » qui écrit dans un fichier.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const php = spawnSync('php', ['-v']).status === 0;
const options = { skip: php ? false : 'PHP n’est pas installé' };
const PORT = 8123;
let dossier, serveur, boite;

before(async () => {
  if (!php) return;
  dossier = mkdtempSync(join(tmpdir(), 'envoi-'));
  boite = join(dossier, 'mail.txt');
  writeFileSync(join(dossier, 'sendmail'), `#!/bin/sh\necho "ARGS $@" > ${boite}\ncat >> ${boite}\n`);
  chmodSync(join(dossier, 'sendmail'), 0o755);
  writeFileSync(join(dossier, 'config.php'), `<?php return ['expediteur'=>'site@exemple.org','destinataires'=>['contact'=>'contact@exemple.org','pollution'=>'milieux@exemple.org'],'domaines'=>['exemple.org'],'sel'=>'x'];`);
  serveur = spawn('php', ['-d', `sendmail_path=${join(dossier, 'sendmail')} -t`, '-d', `sys_temp_dir=${dossier}`, '-S', `127.0.0.1:${PORT}`, '-t', 'public'], { env: { ...process.env, AAPPMA_CONFIG: join(dossier, 'config.php') }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${PORT}/api/envoi.php`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
});
after(() => { serveur?.kill(); if (dossier) rmSync(dossier, { recursive: true, force: true }); });

async function envoyer(champs, entetes = {}) {
  rmSync(boite, { force: true });
  rmSync(join(dossier, 'aappma-envois'), { recursive: true, force: true });
  const corps = new FormData();
  for (const [k, v] of Object.entries(champs)) for (const x of [v].flat()) x instanceof Blob ? corps.append(k, x, x.name ?? 'photo.png') : corps.append(k, x);
  const r = await fetch(`http://127.0.0.1:${PORT}/api/envoi.php`, { method: 'POST', body: corps, redirect: 'manual', headers: entetes });
  return { vers: r.headers.get('location'), mail: existsSync(boite) ? readFileSync(boite, 'utf8') : null };
}
const contact = { type: 'contact', nom: 'Élodie', email: 'elodie@exemple.fr', sujet: 'Autre', message: 'Bonjour\nà tous', accord: 'oui', debut: '1' };
const texte = (mail) => Buffer.from(mail.split(/\r?\n\r?\n/)[1].replace(/\s/g, ''), 'base64').toString('utf8');

test('un message de contact part au bon destinataire', options, async () => {
  const { vers, mail } = await envoyer(contact);
  assert.equal(vers, '/message-envoye/');
  assert.match(mail, /^To: contact@exemple\.org/m);
  assert.match(mail, /^Reply-To: elodie@exemple\.fr/m);
  assert.match(texte(mail), /Nom : Élodie[\s\S]*Bonjour\nà tous/);
});

test('les robots sont ignorés sans le savoir', options, async () => {
  assert.deepEqual(await envoyer({ ...contact, site: 'http://spam' }), { vers: '/message-envoye/', mail: null });
  assert.deepEqual(await envoyer({ ...contact, debut: String(Math.floor(Date.now() / 1000)) }), { vers: '/message-envoye/', mail: null });
});

test('les saisies incorrectes sont refusées', options, async () => {
  for (const faux of [{ email: 'pas-un-mail' }, { nom: '' }, { accord: '' }, { type: 'autre' }, { message: 'x'.repeat(4001) }]) {
    const { vers, mail } = await envoyer({ ...contact, ...faux });
    assert.equal(vers, '/message-non-envoye/', JSON.stringify(faux).slice(0, 60));
    assert.equal(mail, null);
  }
  assert.equal((await envoyer(contact, { Origin: 'https://autre-site.fr' })).mail, null);
});

test('impossible d’ajouter un destinataire par le sujet ou l’e-mail', options, async () => {
  const { mail } = await envoyer({ ...contact, sujet: 'Autre\r\nBcc: pirate@exemple.net' });
  assert.doesNotMatch(mail, /^Bcc:/m);
  assert.equal((await envoyer({ ...contact, email: 'a@exemple.fr\r\nBcc: pirate@exemple.net' })).mail, null);
});

test('un signalement accepte une vraie photo et refuse un faux fichier', options, async () => {
  const pollution = { type: 'pollution', lieu: 'Truyère, Malzieu', date: '2026-12-26T10:00', message: 'Eau blanche', accord: 'oui', debut: '1' };
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const ok = await envoyer({ ...pollution, 'photos[]': new Blob([png], { type: 'image/png' }) });
  assert.equal(ok.vers, '/message-envoye/');
  assert.match(ok.mail, /^To: milieux@exemple\.org/m);
  assert.match(ok.mail, /filename="photo-1\.png"/);
  const faux = await envoyer({ ...pollution, 'photos[]': new Blob(['<?php echo 1;'], { type: 'image/png' }) });
  assert.deepEqual(faux, { vers: '/message-non-envoye/', mail: null });
});

test('au-delà de six envois par heure, le visiteur est bloqué', options, async () => {
  const corps = () => { const f = new FormData(); for (const [k, v] of Object.entries(contact)) f.append(k, v); return f; };
  rmSync(join(dossier, 'aappma-envois'), { recursive: true, force: true });
  const vers = [];
  for (let i = 0; i < 7; i++) vers.push((await fetch(`http://127.0.0.1:${PORT}/api/envoi.php`, { method: 'POST', body: corps(), redirect: 'manual' })).headers.get('location'));
  assert.deepEqual(vers.slice(0, 6), Array(6).fill('/message-envoye/'));
  assert.equal(vers[6], '/message-non-envoye/');
});
