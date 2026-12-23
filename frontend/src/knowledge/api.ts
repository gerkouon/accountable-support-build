import { request, type Status } from '../api'

export interface ArticleDraft {
  title: string
  category: string
  body: string
}

export interface Article extends ArticleDraft {
  id: number
  created_at: string
  updated_at: string
}

export interface ArticleSummary extends Article {
  ticket_count: number
}

export interface ArticleList {
  articles: ArticleSummary[]
  total: number
  categories: string[]
}

export interface LinkedTicket {
  number: number
  subject: string
  status: Status
  organization_name: string
}

export interface ArticleWithTickets extends Article {
  tickets: LinkedTicket[]
}

export function saveArticle(id: number | undefined, draft: ArticleDraft): Promise<Article> {
  return request<Article>(id ? `/articles/${id}` : '/articles', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
}
