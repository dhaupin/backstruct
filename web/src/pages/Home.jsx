/**
 * pages/Home.jsx - the landing.
 *
 * usePageMeta lives in the component BODY (calling it inside another effect
 * was an invalid hook call), the .code pre carries the token classes the docs
 * Rouge output shares, and CTAs compose .btn + a modifier.
 */
import usePageMeta from '../hooks/usePageMeta.js'
import site, { routeMeta } from '../site.js'

const GATES = [
  ['back-dates', 'an entry with no until, or a date that passed with no decision'],
  ['back-code', 'an entry whose code is gone, or an annotation with no entry'],
  ['back-proof', 'a legacy path with no runnable proof, or one that stopped running'],
  ['back-target', 'a replace that points at something itself retired'],
  ['back-silent-alias', 'an alias of an owned name that still resolves - a flag may warn'],
  ['back-order', 'a removal dated before its until, with no decision recorded'],
  ['back-tombstone', 'a retired thing with no died version or no replacement'],
]

const VERBS = [
  ['check', 'runs the seven gates and names file:line for every finding'],
  ['plan', 'lists what is retirable now, and the proof that blocks each item'],
  ['trace', 'answers "what happened to this name" for a live entry or a tombstone'],
  ['fixtures', 'materializes the old version and records its digest'],
  ['retire', 'refuses while the proof still exists, then writes the tombstone'],
  ['page', 'renders this registry as the /back page a reader can check'],
  ['drift', 'refuses a state document that names no commit or has fallen behind'],
  ['release', 'refuses a version whose changelog, package, and announcement disagree'],
  ['verify', 're-judges an evidence bundle by re-running the audit, not by hashing it'],
]

export default function Home() {
  const meta = routeMeta('/')
  usePageMeta({ siteUrl: site.url, path: '/', title: meta.title, description: meta.description })
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <p className="eyebrow">{site.name}</p>
          <h1>{site.tagline}</h1>
          <p className="lede">{site.description}</p>
          <div className="cta-row">
            <a className="btn btn-primary" href={`${site.docs.url}/how/`}>Adopt it in four steps</a>
            <a className="btn btn-ghost" href={`${site.repo}/blob/main/SPEC.md`}>Read SPEC 1</a>
          </div>
          <div className="chips">
            <span className="chip">one registry</span>
            <span className="chip">seven gates</span>
            <span className="chip">nine verbs</span>
            <span className="chip">a tombstone at every removal</span>
            <span className="chip">no dependencies</span>
          </div>
          <pre className="code">
            <span className="cm"># back.json - the claim: what we carry, until when, proven how</span>
            {'\n'}{'{'}
            {'\n  '}<span className="s">"id"</span>{': '}<span className="s">"profile-flag"</span>{','}
            {'\n  '}<span className="s">"kind"</span>{': '}<span className="s">"surface"</span>{','}
            {'\n  '}<span className="s">"what"</span>{': '}<span className="s">"--profile &lt;name&gt;"</span>{','}
            {'\n  '}<span className="s">"replace"</span>{': '}<span className="s">"--preset &lt;name&gt;"</span>{','}
            {'\n  '}<span className="s">"since"</span>{': '}<span className="s">"1.10.0"</span>{','}
            {'\n  '}<span className="s">"until"</span>{': '}<span className="s">"2.0.0"</span>{','}
            {'\n  '}<span className="s">"deprecatedIn"</span>{': '}<span className="s">"1.10.0"</span>{','}
            {'\n  '}<span className="s">"proof"</span>{': '}<span className="s">"tests/presets.test.cjs"</span>{','}
            {'\n  '}<span className="s">"code"</span>{': ['}<span className="s">"src/args.mjs:88"</span>{'],'}
            {'\n  '}<span className="s">"owner"</span>{': '}<span className="s">"@dhaupin"</span>{','}
            {'\n'}{'}'}
            {'\n\n'}<span className="cm"># src/args.mjs - the other half the gate reads</span>
            {'\n'}<span className="cm">// BACKSTRUCT: profile-flag - reads --profile as --preset until 2.0.0</span>
            {'\n\n'}<span className="cm">$ backstruct check</span>
            {'\n'}<span className="ok">backstruct check: PASS</span> <span className="dim">(every entry has a date, a code claim, and a proof)</span>
          </pre>
        </div>
      </section>

      <div className="band thesis">
        <div className="wrap">
          <p className="band-line">
            Legacy is rarely deleted on purpose. It is <span className="accent">forgotten</span> - and a registry
            with a death date is how a repository remembers what it still owes.
          </p>
        </div>
      </div>

      <section className="section">
        <div className="wrap">
          <h2 className="section-title">Three claims the code has to keep</h2>
          <p className="sub">A DEPRECATED.md is a list somebody maintains. A registry is a claim the tree keeps making.</p>
          <div className="grid">
            <article className="card">
              <h3><span className="glyph">◆</span>Pulled from code, both ways</h3>
              <p>An entry whose code is gone fails, and a <code>BACKSTRUCT:</code> annotation with no entry fails. The registry cannot drift from the tree in either direction, because the gate reads both.</p>
            </article>
            <article className="card">
              <h3><span className="glyph">◆</span>Runnable</h3>
              <p>Every entry names a proof: a test, a fixture, a stamped tree that still exercises the old shape. A legacy path nobody can run is a rumour, not a support commitment.</p>
            </article>
            <article className="card">
              <h3><span className="glyph">◆</span>Finite</h3>
              <p>Every entry has an <code>until</code>. A passed date fails the build, and moving it later needs a recorded decision in the same commit, so drift shows up in the diff.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2 className="section-title">Seven gates, one command</h2>
          <p className="sub">Each finding names a file and a line. A gate that cannot point at a place is a rumour.</p>
          <div className="table-wrap">
            <table className="attacks">
              <thead>
                <tr><th>gate</th><th>what it refuses</th></tr>
              </thead>
              <tbody>
                {GATES.map(([gate, what]) => (
                  <tr key={gate}>
                    <td className="mod">{gate}</td>
                    <td><span className="what">{what}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2 className="section-title">A retirement leaves a tombstone</h2>
          <p className="sub">Deleting a legacy thing leaves a hole, and a hole is where the next person wastes a day.</p>
          <p className="lede">
            <code>retire</code> refuses while the proof still exists. When you overrule it, it writes a record at the
            site of the removal: a tombstone in the registry, a one-line comment where the code was, and a stub at the
            old URL. The old name resolves to an explanation instead of to a 404.
          </p>
          <pre className="code">
            <span className="cm"># back.json - a tombstone: append-only, never edited</span>
            {'\n'}{'{'}
            {'\n  '}<span className="s">"id"</span>{': '}<span className="s">"profile-flag"</span>{','}
            {'\n  '}<span className="s">"kind"</span>{': '}<span className="s">"surface"</span>{','}
            {'\n  '}<span className="s">"what"</span>{': '}<span className="s">"--profile &lt;name&gt;"</span>{','}
            {'\n  '}<span className="s">"replace"</span>{': '}<span className="s">"--preset &lt;name&gt;"</span>{','}
            {'\n  '}<span className="s">"died"</span>{': '}<span className="s">"2.0.0"</span>{','}
            {'\n  '}<span className="s">"decision"</span>{': '}<span className="s">"your-org/your-repo#412"</span>
            {'\n'}{'}'}
            {'\n\n'}<span className="cm"># src/args.mjs - what a grep for the old flag finds</span>
            {'\n'}<span className="cm">// BACKSTRUCT-TOMBSTONE: profile-flag -&gt; --preset, died 2.0.0</span>
          </pre>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2 className="section-title">The verbs</h2>
          <p className="sub">Five registry verbs, plus four surface verbs: <code>page</code> renders the registry, <code>drift</code> and <code>release</code> judge a document against a tree, and <code>verify</code> re-judges an evidence bundle.</p>
          <div className="pipeline">
            {VERBS.map(([verb, what], i) => (
              <div className="pipe-step" key={verb}>
                <span className="pipe-n">{String(i + 1).padStart(2, '0')}</span>
                <div><strong>{verb}</strong> <span>{what}</span></div>
              </div>
            ))}
          </div>
          <p className="sub" style={{ marginTop: 22 }}>
            <code>drift</code> compares a state document with the tree it describes. <code>release</code> refuses a
            version with no dated notes or no announcement. Both answer in JSON, and both exit 1 on findings.
          </p>
        </div>
      </section>

      <div className="band band-cta">
        <div className="wrap">
          <h2>Start with what you already know you carry.</h2>
          <p className="sub">
            A flag kept for one customer. A page that moved. A config key nobody writes any more. Write down one,
            give it a date, and let the gate hold you to it.
          </p>
          <div className="cta-row" style={{ marginBottom: 0 }}>
            <a className="btn btn-primary" href={`${site.docs.url}/why/`}>Why it exists</a>
            <a className="btn btn-ghost" href={`${site.docs.url}/back/`}>This repo's /back page</a>
          </div>
        </div>
      </div>
    </>
  )
}

