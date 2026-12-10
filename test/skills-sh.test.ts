import { describe, expect, it } from 'vitest'
import { createSkillsShClient, NetworkError, SourceGoneError } from '../src/skills-sh.js'

/** A fetch stand-in that answers by URL and records what was asked. */
function fakeFetch(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = []
  const fetchImpl = async (input: string | URL) => {
    const url = String(input)
    calls.push(url)
    const route = Object.entries(routes).find(([prefix]) => url.startsWith(prefix))
    if (!route) throw new TypeError('fetch failed')
    return route[1]()
  }
  return { fetchImpl: fetchImpl as typeof fetch, calls }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('Skills.sh client: search', () => {
  it('maps search results to Catalog Skills with their Skills.sh page', async () => {
    const { fetchImpl, calls } = fakeFetch({
      'https://www.skills.sh/api/search': () =>
        json({
          skills: [
            { id: 'vercel-labs/skills/find-skills', source: 'vercel-labs/skills', skillId: 'find-skills', name: 'find-skills', installs: 1234 },
          ],
        }),
    })
    const client = createSkillsShClient({ fetchImpl })

    const skills = await client.search('find')

    expect(calls[0]).toBe('https://www.skills.sh/api/search?q=find&limit=20')
    expect(skills).toEqual([
      {
        source: 'vercel-labs/skills',
        skillId: 'find-skills',
        name: 'find-skills',
        installs: 1234,
        pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
      },
    ])
  })

  it('returns an empty list when nothing matches', async () => {
    const { fetchImpl } = fakeFetch({ 'https://www.skills.sh/api/search': () => json({ skills: [], count: 0 }) })
    expect(await createSkillsShClient({ fetchImpl }).search('zzqxjv')).toEqual([])
  })

  it('does not call Skills.sh for a query shorter than 2 characters', async () => {
    const { fetchImpl, calls } = fakeFetch({})
    expect(await createSkillsShClient({ fetchImpl }).search(' a ')).toEqual([])
    expect(calls).toHaveLength(0)
  })

  it('encodes the query', async () => {
    const { fetchImpl, calls } = fakeFetch({ 'https://www.skills.sh/api/search': () => json({ skills: [] }) })
    await createSkillsShClient({ fetchImpl }).search('react & next')
    expect(calls[0]).toBe('https://www.skills.sh/api/search?q=react+%26+next&limit=20')
  })

  it('drops entries with a malformed source or skill id', async () => {
    const { fetchImpl } = fakeFetch({
      'https://www.skills.sh/api/search': () =>
        json({
          skills: [
            { source: 'open.feishu.cn', skillId: 'lark-event', name: 'lark-event', installs: 1 },
            { source: 'a/b', skillId: '../x', name: 'x', installs: 1 },
            { source: 'a/b', skillId: 'ok', name: 'ok', installs: 2 },
          ],
        }),
    })
    const skills = await createSkillsShClient({ fetchImpl }).search('xx')
    expect(skills.map(s => s.skillId)).toEqual(['ok'])
  })

  it('throws a NetworkError when Skills.sh cannot be reached', async () => {
    const { fetchImpl } = fakeFetch({})
    await expect(createSkillsShClient({ fetchImpl }).search('react')).rejects.toBeInstanceOf(NetworkError)
  })

  it('throws a NetworkError on a server error', async () => {
    const { fetchImpl } = fakeFetch({ 'https://www.skills.sh/api/search': () => json({ error: 'boom' }, 500) })
    await expect(createSkillsShClient({ fetchImpl }).search('react')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('Skills.sh client: download', () => {
  const url = 'https://www.skills.sh/api/download/vercel-labs/skills/find-skills'

  it('returns the files Skills.sh serves', async () => {
    const { fetchImpl, calls } = fakeFetch({
      [url]: () => json({ files: [{ path: 'SKILL.md', contents: '# hi', extra: 1 }], hash: 'abc' }),
    })
    const result = await createSkillsShClient({ fetchImpl }).download('vercel-labs/skills', 'find-skills')
    expect(calls).toEqual([url])
    expect(result).toEqual({ files: [{ path: 'SKILL.md', contents: '# hi' }] })
  })

  it('maps 404 to Source Gone', async () => {
    const { fetchImpl } = fakeFetch({ [url]: () => json({ error: 'not_found' }, 404) })
    await expect(createSkillsShClient({ fetchImpl }).download('vercel-labs/skills', 'find-skills')).rejects.toBeInstanceOf(SourceGoneError)
  })

  it.each([
    ['an HTTP 500', () => json({}, 500)],
    ['a body without files', () => json({ hash: 'x' })],
    ['a file without contents', () => json({ files: [{ path: 'SKILL.md' }] })],
  ])('maps %s to a NetworkError', async (_label, respond) => {
    const { fetchImpl } = fakeFetch({ [url]: respond })
    await expect(createSkillsShClient({ fetchImpl }).download('vercel-labs/skills', 'find-skills')).rejects.toBeInstanceOf(NetworkError)
  })

  it('maps a connection failure to a NetworkError', async () => {
    const { fetchImpl } = fakeFetch({})
    await expect(createSkillsShClient({ fetchImpl }).download('a/b', 'c')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('Skills.sh client: describe', () => {
  const page = (description: string) =>
    new Response(`<html><head><meta name="description" content="${description}"/></head></html>`, { status: 200 })

  it('reads the description from the skill page', async () => {
    const { fetchImpl, calls } = fakeFetch({
      'https://www.skills.sh/vercel-labs/skills/find-skills': () =>
        page('Helps users discover &quot;skills&quot; &amp; install them'),
    })
    const description = await createSkillsShClient({ fetchImpl }).describe('vercel-labs/skills', 'find-skills')
    expect(calls[0]).toBe('https://www.skills.sh/vercel-labs/skills/find-skills')
    expect(description).toBe('Helps users discover "skills" & install them')
  })

  it('returns null for the placeholder description of an unknown skill', async () => {
    const { fetchImpl } = fakeFetch({
      'https://www.skills.sh/a/b/nope': () => page('nope — an installable skill for AI agents, published by a/b.'),
    })
    expect(await createSkillsShClient({ fetchImpl }).describe('a/b', 'nope')).toBeNull()
  })

  it('reads the description whatever the attribute order or quoting', async () => {
    const { fetchImpl } = fakeFetch({
      'https://www.skills.sh/a/b/c': () =>
        new Response(`<meta property="og:title" content="x"><meta content='Reordered' data-x="1" NAME="Description">`),
    })
    expect(await createSkillsShClient({ fetchImpl }).describe('a/b', 'c')).toBe('Reordered')
  })

  it('returns null when the page has no description', async () => {
    const { fetchImpl } = fakeFetch({ 'https://www.skills.sh/a/b/c': () => new Response('<html></html>') })
    expect(await createSkillsShClient({ fetchImpl }).describe('a/b', 'c')).toBeNull()
  })

  it('throws a NetworkError when the page cannot be fetched', async () => {
    const { fetchImpl } = fakeFetch({})
    await expect(createSkillsShClient({ fetchImpl }).describe('a/b', 'c')).rejects.toBeInstanceOf(NetworkError)
  })
})
