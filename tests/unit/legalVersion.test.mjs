// scripts/legal-version.js + src/plugins/legal-files.js — a change to a legal text needs a new number, and what the
// app reads pairs that number with exactly its own text.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const require = createRequire(import.meta.url)
const { DIR, bump, check, legalText } = require('../../scripts/legal-version.js')
const { homeDocs, legalFiles } = require('../../src/plugins/legal-files.js')
const ROOT = path.join(import.meta.dirname, '../..')

const yaml = (document, version = '2.0.2') => `# comment\ndocument: ${document}\nversion: "${version}"\nlast_modified: "2026-12-01T00:00:00Z"\nagree_version: "2.0.0"\nagree_modified: "2026-11-01T00:00:00Z"\n`
const page = (text, title = 'T') => `---\nid: x\ntitle: ${title}\n---\n\n${text}\n`

/** A repository whose first commit numbers both documents 2.0.2. */
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-'))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd: root })
  const write = (name, body) => {
    const file = path.join(root, DIR, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, body)
  }
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'x') }
  git('init', '-q')
  write('terms/index.md', page('Be good.'))
  write('privacy/index.md', page('We keep little.'))
  write('terms.yaml', yaml('terms_of_service'))
  write('privacy.yaml', yaml('privacy_policy'))
  commit()
  return { root, write, commit }
}

test('a text that changed without a new number is reported, committed or not', () => {
  const { root, write, commit } = repo()
  assert.deepEqual(check(root), [])
  write('terms/index.md', page('Be very good.'))
  assert.match(check(root).join(), /terms\/index\.md changed after version 2\.0\.2.*bump terms/)
  commit()
  assert.equal(check(root).length, 1)
  bump(root, 'terms', 'non-material')
  assert.deepEqual(check(root), [])
  commit()
  assert.deepEqual(check(root), [])
})

test('the page title for search engines is not legal text', () => {
  const { root, write } = repo()
  write('terms/index.md', page('Be good.', 'A better search title'))
  assert.deepEqual(check(root), [])
})

test('a version that went down, or a file nobody can read, is reported', () => {
  const { root, write } = repo()
  write('terms.yaml', yaml('terms_of_service', '2.0.1'))
  write('privacy.yaml', yaml('terms_of_service'))
  const said = check(root).join('\n')
  assert.match(said, /terms\.yaml: the version went down/)
  assert.match(said, /privacy\.yaml: document must be privacy_policy/)
  write('terms.yaml', yaml('terms_of_service', '2.0'))
  assert.match(check(root).join('\n'), /no version/)
  assert.throws(() => legalFiles(root, 'https://site.test'), /no version/)
})

test('material and urgent set the numbers after them to zero', () => {
  const { root } = repo()
  assert.match(bump(root, 'terms', 'non-material'), /terms: 2\.0\.3/)
  assert.match(bump(root, 'terms', 'urgent'), /terms: 2\.1\.0/)
  assert.match(bump(root, 'terms', 'non-material'), /terms: 2\.1\.1/)
  assert.match(bump(root, 'terms', 'material'), /terms: 3\.0\.0/)
  assert.throws(() => bump(root, 'terms', 'big'), /material, urgent or non-material/)
})

test('a material or urgent change moves the date the homepage box counts from, a small one does not', () => {
  const { root, write } = repo()
  const changed = () => homeDocs(root).terms.changed
  bump(root, 'terms', 'non-material')
  assert.equal(changed(), '2026-11-01T00:00:00Z')
  for (const kind of ['urgent', 'material']) {
    write('terms.yaml', yaml('terms_of_service'))
    bump(root, 'terms', kind)
    assert.ok(Date.now() - Date.parse(changed()) < 60_000, kind)
    assert.equal(homeDocs(root).terms.url, '/legal/terms/')
  }
  write('terms.yaml', yaml('terms_of_service', '3.0.0'))
  assert.throws(changed, /agree_version/)
  assert.match(check(root).join(), /agree_version/)
})

test('what is published: the text without front matter, and the yaml with the hash of that text', () => {
  const files = legalFiles(ROOT, 'https://wethecitizens.io')
  assert.deepEqual(Object.keys(files).sort(), ['privacy.md', 'privacy.yaml', 'terms.md', 'terms.yaml'])
  for (const name of ['terms', 'privacy']) {
    const source = fs.readFileSync(path.join(ROOT, DIR, name, 'index.md'), 'utf8')
    assert.equal(files[`${name}.md`], legalText(source))
    assert.match(files[`${name}.md`], /^# We the Citizens/)
    assert.ok(source.endsWith(files[`${name}.md`]))
    assert.ok(files[`${name}.yaml`].startsWith(fs.readFileSync(path.join(ROOT, DIR, `${name}.yaml`), 'utf8').trimEnd()))
    const sha256 = crypto.createHash('sha256').update(files[`${name}.md`]).digest('hex')
    assert.ok(files[`${name}.yaml`].includes(`text_url: "https://wethecitizens.io/legal/${name}.md"\ntext_sha256: "${sha256}"`))
  }
})
