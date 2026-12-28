// The version numbers of our Terms of Service and Privacy Policy: site/docs/legal/terms.yaml and privacy.yaml.
//   node scripts/legal-version.js check                                       is every change to the text numbered?
//   node scripts/legal-version.js bump terms|privacy material|urgent|non-material   the next number, dated now
// What each number means is written at the top of the two yaml files. The app at app.WeTheCitizens.io reads them from
// the published site (src/plugins/legal-files.js).
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const DIR = 'site/docs/legal'
const DOCS = {
  terms: { text: 'terms/index.md', document: 'terms_of_service' },
  privacy: { text: 'privacy/index.md', document: 'privacy_policy' },
}
const LINE = /^version:\s*"?(\d+)\.(\d+)\.(\d+)"?\s*$/m
const DATE = /^last_modified:\s*"?([^"\n]+?)"?\s*$/m
const AGREE_LINE = /^agree_version:\s*"?(\d+)\.(\d+)\.(\d+)"?\s*$/m
const AGREE_DATE = /^agree_modified:\s*"?([^"\n]+?)"?\s*$/m

/** What a person agrees to: the document without the page's front matter (its search title is not legal text). */
const legalText = (raw) => raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n\s*/, '')

/** [material, urgent, non-material]; throws when the file is not one of ours. */
function parse(body, name, document) {
  const version = LINE.exec(body)
  const date = DATE.exec(body)
  if (document && !new RegExp(`^document:\\s*${document}\\s*$`, 'm').test(body)) throw new Error(`${name}: document must be ${document}`)
  if (!version) throw new Error(`${name}: no version "1.2.3"`)
  if (!date || Number.isNaN(Date.parse(date[1]))) throw new Error(`${name}: last_modified is not a date`)
  return version.slice(1, 4).map(Number)
}

/** When people last had to agree to the document; the homepage box shows for 4 months after it. Throws when it does not fit. */
const agreeModified = (body, name) => {
  const version = parse(body, name)
  const agree = AGREE_LINE.exec(body)?.slice(1, 4).map(Number)
  const date = AGREE_DATE.exec(body)?.[1]
  if (!agree || agree[0] !== version[0] || agree[1] !== version[1] || agree[2] > version[2])
    throw new Error(`${name}: agree_version must be the version that last raised the material or urgent number`)
  if (!date || Number.isNaN(Date.parse(date))) throw new Error(`${name}: agree_modified is not a date`)
  return date
}

const next = ([material, urgent, small], kind) => {
  if (kind === 'material') return [material + 1, 0, 0]
  if (kind === 'urgent') return [material, urgent + 1, 0]
  if (kind === 'non-material') return [material, urgent, small + 1]
  throw new Error('the kind of change is material, urgent or non-material')
}

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

/** Everything wrong with the two documents in this checkout; empty when all is well. */
function check(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const problems = []
  for (const [name, { text, document }] of Object.entries(DOCS)) {
    const file = `${DIR}/${name}.yaml`
    try {
      const body = fs.readFileSync(path.join(root, file), 'utf8')
      const now = parse(body, file, document)
      agreeModified(body, file)
      // the newest commit that changed the version line, and the text as it was then
      const [numbered] = git('log', '--format=%H', '-G^version:', '--', file).split('\n').filter(Boolean)
      if (!numbered) continue // not committed yet
      const committed = parse(git('show', `${numbered}:${file}`), file)
      if (compare(now, committed) < 0) problems.push(`${file}: the version went down`)
      const before = legalText(git('show', `${numbered}:${DIR}/${text}`))
      const today = legalText(fs.readFileSync(path.join(root, DIR, text), 'utf8'))
      if (before !== today && compare(now, committed) <= 0)
        problems.push(`${DIR}/${text} changed after version ${now.join('.')} was set: node scripts/legal-version.js bump ${name} material|urgent|non-material`)
    } catch (error) {
      problems.push(error.message)
    }
  }
  return problems
}

function bump(root, name, kind) {
  if (!DOCS[name]) throw new Error('the document is terms or privacy')
  const file = path.join(root, DIR, `${name}.yaml`)
  const body = fs.readFileSync(file, 'utf8')
  const version = next(parse(body, name), kind).join('.')
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  let out = body.replace(LINE, `version: "${version}"`).replace(DATE, `last_modified: "${now}"`)
  if (kind !== 'non-material') out = out.replace(AGREE_LINE, `agree_version: "${version}"`).replace(AGREE_DATE, `agree_modified: "${now}"`)
  fs.writeFileSync(file, out)
  return `${name}: ${version}, ${now}. Commit it together with ${DIR}/${DOCS[name].text}.`
}

module.exports = { DIR, DOCS, legalText, parse, agreeModified, check, bump }

if (require.main === module) {
  const root = process.cwd()
  const [command, ...args] = process.argv.slice(2)
  try {
    if (command === 'check') {
      const problems = check(root)
      if (problems.length) throw new Error(problems.join('\n'))
      console.log('The legal documents and their version numbers match.')
    } else if (command === 'bump') console.log(bump(root, ...args))
    else throw new Error('node scripts/legal-version.js check | bump terms|privacy material|urgent|non-material')
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
