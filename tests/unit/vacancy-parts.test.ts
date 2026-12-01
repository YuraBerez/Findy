// The parts of the vacancy reader (spec 009 FR-004) on their own: results that
// extractVacancy hides behind its fallbacks.
import { describe, expect, it } from 'vitest'
import { structuredVacancy } from '../../src/domain/vacancy/structured'
import { attributesOf, clean, elementContent, visibleHtml } from '../../src/domain/vacancy/text'
import { splitTitle } from '../../src/domain/vacancy/title'

const none = { title: null, company: null }

const ldScript = (attributes: string, data: unknown) =>
  `<script ${attributes}>${JSON.stringify(data)}</script>`

const posting = { '@type': 'JobPosting', title: 'QA Engineer', hiringOrganization: 'Acme' }

const microPosting = (body: string, itemtype = 'itemtype="https://schema.org/JobPosting"') =>
  `<div itemscope ${itemtype}>${body}</div>`

describe('clean (FR-004)', () => {
  it('decodes every supported named entity', () => {
    const value =
      '&lt;Lead&gt; &quot;QA&quot; &apos;Ops&apos; &ndash; &mdash; &hellip; ' +
      '&lsquo;a&rsquo; &ldquo;b&rdquo; &middot; &bull;'
    expect(clean(value, 200)).toBe('<Lead> "QA" \'Ops\' – — … ‘a’ “b” · •')
  })

  it('decodes upper-case hex references and keeps references outside Unicode', () => {
    expect(clean('Dev &#X2014; QA', 200)).toBe('Dev — QA')
    expect(clean('A&#0;B &#x110000; &#x10FFFF;', 200)).toBe('A&#0;B &#x110000; \u{10ffff}')
  })

  it('puts a space where a tag was', () => {
    expect(clean('Mobile<br>Developer', 200)).toBe('Mobile Developer')
  })

  it('returns null for a value with only tags and whitespace', () => {
    expect(clean(' <b> </b>\n', 200)).toBeNull()
  })

  it('removes the space left at the end of a cut value', () => {
    expect(clean('Senior QA Engineer', 7)).toBe('Senior')
  })
})

describe('attributesOf (FR-004)', () => {
  it('allows spaces around "="', () => {
    expect(attributesOf('<meta property = "og:title" content = \'QA\'>')).toEqual(
      new Map([
        ['property', 'og:title'],
        ['content', 'QA'],
      ]),
    )
  })
})

describe('visibleHtml (FR-004)', () => {
  it('puts a space where a comment or a script was', () => {
    expect(visibleHtml('Acme<!-- ad -->Corp')).toBe('Acme Corp')
    expect(visibleHtml('Acme<script>track()</script >Corp')).toBe('Acme Corp')
  })
})

describe('elementContent (FR-004)', () => {
  it('reads the element that starts at the index', () => {
    expect(elementContent('<p><b>Acme</b> Corp</p>', 3)).toBe('Acme')
  })

  it('returns null when no tag starts at the index or the end tag is missing', () => {
    expect(elementContent('Company: <b>Acme</b>', 0)).toBeNull()
    expect(elementContent('<span>Acme', 0)).toBeNull()
  })
})

describe('splitTitle (FR-004 step 2)', () => {
  it('returns nulls for an empty title and for a title that is only the site name', () => {
    expect(splitTitle(undefined, null, undefined)).toEqual(none)
    expect(splitTitle(' ', 'Djinni', undefined)).toEqual(none)
    expect(splitTitle('Djinni', 'Djinni', undefined)).toEqual(none)
  })

  it('compares site names by letters and digits only', () => {
    expect(splitTitle('Robota UA · Designer · Initech', 'robota.ua', undefined)).toEqual({
      title: 'Designer',
      company: 'Initech',
    })
  })
})

describe('structuredVacancy: JSON-LD (FR-004 step 1)', () => {
  it.each([
    ['other attributes first', 'data-rh="true" type="application/ld+json"'],
    ['spaces around "="', 'type = "application/ld+json"'],
    ['no quotes', 'type=application/ld+json'],
    ['other attributes after', 'type="application/ld+json" id="job"'],
  ])('reads a script with %s', (_case, attributes) => {
    expect(structuredVacancy(ldScript(attributes, posting))).toEqual({
      title: 'QA Engineer',
      company: 'Acme',
    })
  })

  it('skips a null JSON-LD block and a null organisation', () => {
    const html =
      ldScript('type="application/ld+json"', null) +
      ldScript('type="application/ld+json"', { ...posting, hiringOrganization: null })
    expect(structuredVacancy(html)).toEqual({ title: 'QA Engineer', company: null })
  })

  it('returns nulls for a page without job posting data', () => {
    expect(structuredVacancy('<p>Nothing here</p>')).toEqual(none)
  })

  it('takes the company from microdata when JSON-LD has only the title', () => {
    const html =
      ldScript('type="application/ld+json"', { '@type': 'JobPosting', title: 'From JSON-LD' }) +
      microPosting('<span itemprop="hiringOrganization">Vandelay</span>')
    expect(structuredVacancy(html)).toEqual({ title: 'From JSON-LD', company: 'Vandelay' })
  })
})

describe('structuredVacancy: microdata (FR-004 step 1)', () => {
  it.each([
    ['spaces around "="', 'itemtype = "https://schema.org/JobPosting"'],
    ['no quotes', 'itemtype=https://schema.org/JobPosting'],
  ])('reads an itemtype with %s', (_case, itemtype) => {
    const html = microPosting('<h1 itemprop="title">SRE</h1>', itemtype)
    expect(structuredVacancy(html)).toEqual({ title: 'SRE', company: null })
  })

  it('takes the name inside the organisation, not an earlier name or the address', () => {
    const html = microPosting(
      `<div itemprop="jobLocation" itemscope itemtype="https://schema.org/Place">
         <span itemprop="name">Kyiv office</span>
       </div>
       <div itemprop="hiringOrganization" itemscope itemtype="https://schema.org/Organization">
         <span itemprop="name">Hooli</span> <span itemprop="address">Palo Alto</span>
       </div>
       <h1 itemprop="title">Data Engineer</h1>`,
    )
    expect(structuredVacancy(html)).toEqual({ title: 'Data Engineer', company: 'Hooli' })
  })

  it('gives no company when the posting has no organisation', () => {
    const html = microPosting(
      `<h1 itemprop="title">Data Engineer</h1>
       <div itemprop="jobLocation" itemscope itemtype="https://schema.org/Place">
         <span itemprop="name">Kyiv office</span>
       </div>`,
    )
    expect(structuredVacancy(html)).toEqual({ title: 'Data Engineer', company: null })
  })
})
