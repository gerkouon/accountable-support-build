import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { request } from '../api'
import { saveArticle, type Article, type ArticleDraft, type ArticleList } from '../knowledge/api'
import '../knowledge/knowledge.css'

const EMPTY: ArticleDraft = { title: '', category: '', body: '' }

/** Writes a new article, or edits the one in the address. */
export default function ArticleFormPage() {
  const id = Number(useParams().id) || undefined
  const navigate = useNavigate()
  const [article, setArticle] = useState<ArticleDraft | undefined>(id ? undefined : EMPTY)
  const [categories, setCategories] = useState<string[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    // The list of categories is only a help for typing, so the form works without it.
    request<ArticleList>('/articles').then(
      (list) => setCategories(list.categories),
      () => {},
    )
    if (id) {
      request<Article>(`/articles/${id}`).then(setArticle, () =>
        setError('Couldn’t load this article. It may not exist.'),
      )
    }
  }, [id])

  const back = id ? `/knowledge/${id}` : '/knowledge'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const draft = { title: text('title'), category: text('category'), body: text('body') }
    if (!draft.title || !draft.category || !draft.body) {
      setError('Add a title, a category and the article.')
      return
    }
    setSaving(true)
    try {
      const saved = await saveArticle(id, draft)
      navigate(`/knowledge/${saved.id}`, { state: { saved: true } })
    } catch {
      setError('Couldn’t save the article. Try again.')
      setSaving(false)
    }
  }

  return (
    <>
      <h1>{id ? 'Edit article' : 'New article'}</h1>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {article && (
        <form className="panel form article-form" onSubmit={submit} noValidate>
          <label>
            Title
            <input name="title" defaultValue={article.title} />
          </label>
          <label>
            Category
            <input name="category" list="categories" defaultValue={article.category} />
            <datalist id="categories">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </label>
          <label>
            Article
            <textarea name="body" rows={16} defaultValue={article.body} />
          </label>
          <div className="row actions">
            <button type="submit" className="button" disabled={saving}>
              Save article
            </button>
            <Link to={back}>Cancel</Link>
          </div>
        </form>
      )}
    </>
  )
}
