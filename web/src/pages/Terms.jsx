/**
 * pages/Terms.jsx - the terms page, written against the .legal styles.
 */
import { Link } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Terms() {
  const meta = routeMeta('/terms')
  usePageMeta({
    siteUrl: site.url,
    path: '/terms',
    title: meta.title,
    description: meta.description,
  })
  return (
    <section className="section" style={{ paddingTop: 56 }}>
      <div className="wrap legal">
        <h1>Terms</h1>
        <p>
          backstruct is open source software, published under the MIT license. The license text in
          the repository is the agreement; this page is a plain summary of what it means for this
          site.
        </p>

        <h3>What you may do</h3>
        <ul>
          <li><strong>Use it.</strong> Run backstruct on any repository, private or public, at no cost.</li>
          <li><strong>Change it.</strong> Fork it, modify it, and ship your version, including commercially.</li>
          <li><strong>Keep the notice.</strong> The MIT license asks that the copyright and permission notice travel with substantial copies.</li>
        </ul>

        <h3>What it does not carry</h3>
        <ul>
          <li><strong>No warranty.</strong> The software is provided as is. A gate that passes is evidence about a tree, not a guarantee about your product.</li>
          <li><strong>No service.</strong> This site is a landing page and documentation. There is no hosted registry, no account, and no availability commitment.</li>
          <li><strong>No advice.</strong> The docs describe how the tool behaves. Deciding what is safe to remove from your project stays your call.</li>
        </ul>

        <h3>Changes</h3>
        <p>
          These terms describe the site as of December 2026. A change lands in the repository
          history with the commit that makes it.
        </p>

        <p style={{ marginTop: 26 }}>
          <Link to="/" className="btn btn-ghost">Back home</Link>
        </p>
      </div>
    </section>
  )
}
