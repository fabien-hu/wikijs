import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const endpoint = process.env.WIKIJS_GRAPHQL_URL || 'http://localhost:8080/graphql'
const token = process.env.WIKIJS_API_TOKEN
const fixtureFile = process.env.WIKIJS_FIXTURE_FILE || resolve('fixtures/pages.json')
const defaultLocale = process.env.WIKIJS_LOCALE || 'en'

if (!token) {
  throw new Error('Set WIKIJS_API_TOKEN before running fixtures. Create it in Wiki.js under Administration > API Access.')
}

const pageListQuery = `
  query PageList($locale: String!) {
    pages {
      list(locale: $locale) {
        id
        path
        title
      }
    }
  }
`

const createPageMutation = `
  mutation CreatePage(
    $content: String!
    $description: String!
    $editor: String!
    $isPublished: Boolean!
    $isPrivate: Boolean!
    $locale: String!
    $path: String!
    $publishEndDate: Date
    $publishStartDate: Date
    $scriptCss: String
    $scriptJs: String
    $tags: [String]!
    $title: String!
  ) {
    pages {
      create(
        content: $content
        description: $description
        editor: $editor
        isPublished: $isPublished
        isPrivate: $isPrivate
        locale: $locale
        path: $path
        publishEndDate: $publishEndDate
        publishStartDate: $publishStartDate
        scriptCss: $scriptCss
        scriptJs: $scriptJs
        tags: $tags
        title: $title
      ) {
        responseResult {
          succeeded
          errorCode
          slug
          message
        }
        page {
          id
          path
          title
        }
      }
    }
  }
`

const updatePageMutation = `
  mutation UpdatePage(
    $id: Int!
    $content: String
    $description: String
    $editor: String
    $isPublished: Boolean
    $isPrivate: Boolean
    $locale: String
    $path: String
    $publishEndDate: Date
    $publishStartDate: Date
    $scriptCss: String
    $scriptJs: String
    $tags: [String]
    $title: String
  ) {
    pages {
      update(
        id: $id
        content: $content
        description: $description
        editor: $editor
        isPublished: $isPublished
        isPrivate: $isPrivate
        locale: $locale
        path: $path
        publishEndDate: $publishEndDate
        publishStartDate: $publishStartDate
        scriptCss: $scriptCss
        scriptJs: $scriptJs
        tags: $tags
        title: $title
      ) {
        responseResult {
          succeeded
          errorCode
          slug
          message
        }
        page {
          id
          path
          title
        }
      }
    }
  }
`

const pages = await loadPages()

for (const page of pages) {
  await upsertPage(page)
}

console.log(`Seeded ${pages.length} Wiki.js page(s).`)

async function loadPages() {
  const raw = await readFile(fixtureFile, 'utf8')
  const pages = JSON.parse(raw)

  if (!Array.isArray(pages)) {
    throw new Error(`${fixtureFile} must contain a JSON array.`)
  }

  return pages
}

async function upsertPage(page) {
  validatePage(page)

  const contentPath = resolve(dirname(fixtureFile), page.contentFile)
  const content = await readFile(contentPath, 'utf8')
  const path = normalizePath(page.path)
  const locale = page.locale || defaultLocale

  const variables = {
    content,
    description: page.description || '',
    editor: page.editor || 'markdown',
    isPublished: page.isPublished ?? true,
    isPrivate: page.isPrivate ?? false,
    locale,
    path,
    publishEndDate: page.publishEndDate || null,
    publishStartDate: page.publishStartDate || null,
    scriptCss: page.scriptCss || '',
    scriptJs: page.scriptJs || '',
    tags: page.tags || [],
    title: page.title
  }

  const existingData = await graphql(pageListQuery, { locale })
  const existingPage = existingData.pages.list.find(page => normalizePath(page.path) === path)

  if (existingPage?.id) {
    const data = await graphql(updatePageMutation, { id: existingPage.id, ...variables })
    assertMutation(data.pages.update, 'update', locale, path)
    console.log(`Updated ${locale}/${path}`)
    return
  }

  const data = await graphql(createPageMutation, variables)
  assertMutation(data.pages.create, 'create', locale, path)
  console.log(`Created ${locale}/${path}`)
}

async function graphql(query, variables) {
  const response = await fetchWithRetry(endpoint, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ query, variables })
  })

  const body = await response.text()
  let payload

  try {
    payload = JSON.parse(body)
  } catch {
    throw new Error(`Wiki.js returned non-JSON response (${response.status}): ${body.slice(0, 200)}`)
  }

  if (!response.ok) {
    throw new Error(`Wiki.js GraphQL request failed (${response.status}): ${JSON.stringify(payload)}`)
  }

  if (payload.errors?.length) {
    const messages = payload.errors.map(error => error.message).join('; ')
    throw new Error(`Wiki.js GraphQL errors: ${messages}`)
  }

  return payload.data
}

async function fetchWithRetry(url, options, attempts = 15) {
  let lastError

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, options)
      if (response.status < 500) {
        return response
      }
      lastError = new Error(`HTTP ${response.status}`)
    } catch (error) {
      lastError = error
    }

    await sleep(Math.min(1000 * attempt, 5000))
  }

  throw lastError
}

function assertMutation(result, action, locale, path) {
  if (!result?.responseResult?.succeeded) {
    const status = result?.responseResult
    throw new Error(`Could not ${action} ${locale}/${path}: ${status?.message || JSON.stringify(status)}`)
  }
}

function normalizePath(path) {
  const normalized = String(path || '').trim().replace(/^\/+/, '').replace(/\/+$/, '')
  return normalized || 'home'
}

function validatePage(page) {
  for (const field of ['path', 'title', 'contentFile']) {
    if (!page[field]) {
      throw new Error(`Fixture page is missing required field: ${field}`)
    }
  }

  if (page.tags && !Array.isArray(page.tags)) {
    throw new Error(`Fixture page tags must be an array: ${page.path}`)
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
