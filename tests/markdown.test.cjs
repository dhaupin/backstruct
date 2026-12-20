// The landing's shared-content renderer: the subset must survive the docs projection.
const { test } = require('node:test')
const assert = require('node:assert')

const load = () => import('../web/src/components/markdown.js')

test('a table renders as a table, with its cells inlined', async () => {
  const { renderMarkdown } = await load()
  const html = renderMarkdown('| field | meaning |\n| --- | --- |\n| `id` | the key |\n| kind | one of seven |\n')
  assert.match(html, /<table>/)
  assert.match(html, /<th>field<\/th>/)
  assert.match(html, /<td><code>id<\/code><\/td><td>the key<\/td>/)
  assert.match(html, /<td>kind<\/td>/)
})

test('a table ends where the pipes stop, and the prose after it still renders', async () => {
  const { renderMarkdown } = await load()
  const html = renderMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |\n\nafter the table\n')
  assert.match(html, /<\/table><\/div>\n<p>after the table<\/p>/)
})

test('a pipe in prose is not a table', async () => {
  const { renderMarkdown } = await load()
  assert.equal(renderMarkdown('a | b\n'), '<p>a | b</p>')
})

// The docs are rendered by kramdown, not by the renderer above, and a table it
// reads without a header row is a table nobody meant: a paragraph in the middle
// of a flag table turns every row after it into a second table whose first data
// row becomes the header. Nothing in the gate set looks at markdown structure.
test('every table in the docs has a header row, so no paragraph splits one', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const dir = path.join(__dirname, '..', 'docs')
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'))
  const broken = []
  for (const f of files) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n')
    let block = []
    const flush = () => {
      if (block.length >= 2 && !/^\|[\s:|-]+\|$/.test(block[1].text)) broken.push(`${f}:${block[0].n}`)
      block = []
    }
    lines.forEach((text, i) => {
      if (text.trimStart().startsWith('|')) block.push({ text: text.trim(), n: i + 1 })
      else flush()
    })
    flush()
  }
  assert.deepEqual(broken, [], `a table with no header row: ${broken.join(', ')}`)
})
