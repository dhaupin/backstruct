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
