/**
 * src/plugins/legal-files.js — our Terms of Service and Privacy Policy as plain files beside their pages:
 *   /legal/terms.md    /legal/terms.yaml      /legal/privacy.md    /legal/privacy.yaml
 *
 * The app at app.WeTheCitizens.io reads these four to know which version is current and exactly what it says, and asks
 * people to agree again when a version changed (we_citizens repo, pm/terms_agree.mdx). The yaml goes out with the
 * SHA-256 of the text it belongs to, so a new number can never be taken for an old text while caches catch up.
 * A yaml file that cannot be read fails the build: nothing half-numbered is ever published.
 *
 * It also gives the homepage box (src/components/LegalHomeBox) when people last had to agree to each document.
 */
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { DIR, DOCS, agreeModified, legalText, parse } = require('../../scripts/legal-version.js')

function legalFiles(root, siteUrl) {
  const out = {}
  for (const [name, { text, document }] of Object.entries(DOCS)) {
    const yaml = fs.readFileSync(path.join(root, DIR, `${name}.yaml`), 'utf8')
    parse(yaml, `${DIR}/${name}.yaml`, document)
    const body = legalText(fs.readFileSync(path.join(root, DIR, text), 'utf8'))
    const sha256 = crypto.createHash('sha256').update(body, 'utf8').digest('hex')
    out[`${name}.md`] = body
    out[`${name}.yaml`] = `${yaml.trimEnd()}\n# Added when the site was built: the text this version belongs to.\ntext_url: "${siteUrl}/legal/${name}.md"\ntext_sha256: "${sha256}"\n`
  }
  return out
}

/** For the homepage box: { terms: { changed, url }, privacy: { changed, url } }. */
function homeDocs(root) {
  return Object.fromEntries(
    Object.keys(DOCS).map((name) => {
      const file = `${DIR}/${name}.yaml`
      return [name, { changed: agreeModified(fs.readFileSync(path.join(root, file), 'utf8'), file), url: `/legal/${name}/` }]
    }),
  )
}

module.exports = function legalFilesPlugin(context) {
  return {
    name: 'legal-files',
    getPathsToWatch: () => Object.keys(DOCS).map((name) => path.join(context.siteDir, DIR, `${name}.yaml`)),
    async contentLoaded({ actions }) {
      actions.setGlobalData(homeDocs(context.siteDir))
    },
    async postBuild({ outDir }) {
      const files = legalFiles(context.siteDir, context.siteConfig.url.replace(/\/$/, ''))
      for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(outDir, 'legal', name), body)
      console.log(`[legal-files] ${Object.keys(files).join(', ')}`)
    },
  }
}
module.exports.legalFiles = legalFiles
module.exports.homeDocs = homeDocs
