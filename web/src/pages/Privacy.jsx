/**
 * pages/Privacy.jsx - the privacy page, written against the .legal styles.
 */
import { Link } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

export default function Privacy() {
  const meta = routeMeta('/privacy')
  usePageMeta({
    siteUrl: site.url,
    path: '/privacy',
    title: meta.title,
    description: meta.description,
  })
  return (
    <section className="section" style={{ paddingTop: 56 }}>
      <div className="wrap legal">
        <h1>Privacy</h1>
        <p>
          This site is static. It has no accounts, no forms, no analytics script, and no
          advertising.
        </p>

        <h3>What stays in your browser</h3>
        <ul>
          <li><strong>Theme choice.</strong> Two localStorage keys, <code>site-theme</code> and <code>site-paint-scheme</code>, remember whether you picked a light or dark half and which scheme. They never leave your browser, and there is no server here to send them to.</li>
        </ul>

        <h3>What the hosts see</h3>
        <ul>
          <li><strong>Request logs.</strong> The landing is served by Cloudflare Pages and the docs by GitHub Pages. Like any web host they receive the request (IP address, user agent, path) and keep standard logs under their own policies. backstruct adds no analytics on top.</li>
        </ul>

        <h3>What it does not do</h3>
        <ul>
          <li>No cookies set by this site.</li>
          <li>No third-party script reading the page.</li>
          <li>No cross-site tracking, fingerprinting, or advertising identifier.</li>
        </ul>

        <p>
          Questions or corrections belong in the <a href={site.repo}>repository</a>.
        </p>

        <p style={{ marginTop: 26 }}>
          <Link to="/" className="btn btn-ghost">Back home</Link>
        </p>
      </div>
    </section>
  )
}
