'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { useRouter } from 'next/navigation'

type Bookmark = {
  id: string
  title: string
  url: string
}

export default function Dashboard() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [checkingAuth, setCheckingAuth] = useState(true)
  const router = useRouter()

  // 🔐 Protect route
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push('/')
      else setCheckingAuth(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.push('/')
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [router])

  // 🔁 Realtime
  useEffect(() => {
    fetchBookmarks()

    const channel = supabase
      .channel('bookmarks-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookmarks' }, fetchBookmarks)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const fetchBookmarks = async () => {
    const { data } = await supabase
      .from('bookmarks')
      .select('*')
      .order('created_at', { ascending: false })

    setBookmarks(data || [])
  }

  const isValidUrl = (value: string) => {
    try {
      new URL(value)
      return true
    } catch {
      return false
    }
  }

  const addBookmark = async () => {
    if (!title || !url) {
      setMessage('❌ Title and URL are required')
      return
    }

    if (!isValidUrl(url)) {
      setMessage('❌ Please enter a valid URL (https://...)')
      return
    }

    setLoading(true)
    const { error } = await supabase.from('bookmarks').insert({ title, url })

    if (!error) {
      setTitle('')
      setUrl('')
      setMessage('✅ Bookmark added successfully')
      fetchBookmarks()
    }

    setLoading(false)
    setTimeout(() => setMessage(null), 2000)
  }

  const deleteBookmark = async (id: string) => {
    const { error } = await supabase.from('bookmarks').delete().eq('id', id)

    if (!error) {
      setMessage('🗑️ Bookmark deleted successfully')
      setTimeout(() => setMessage(null), 2000)
    }
  }

  const logout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  const filteredBookmarks = bookmarks.filter(
    (b) =>
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.url.toLowerCase().includes(search.toLowerCase())
  )

  if (checkingAuth) {
    return <p className="p-10 text-center">Checking auth...</p>
  }

  return (
    <main className="min-h-screen bg-gray-100 px-3 sm:px-6 py-8">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Search */}
        <input
          className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-black placeholder-black focus:ring-2 focus:ring-black focus:outline-none"
          placeholder="Search bookmarks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* Header */}
        <div className="bg-white rounded-xl shadow p-5 sm:p-6 flex justify-between items-center">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">📌 My Bookmarks</h1>
            <p className="text-gray-500 text-sm mt-1">
              Save and manage your favorite links
            </p>
          </div>

          <button
            onClick={logout}
            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>

        {/* Message */}
        {message && (
          <div className="rounded-lg bg-green-100 border border-green-200 text-green-800 px-4 py-2 text-sm text-center">
            {message}
          </div>
        )}

        {/* Form */}
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 space-y-3">
          <input
            className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-black placeholder-black focus:ring-2 focus:ring-black focus:outline-none"
            placeholder="Bookmark title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <input
            className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm text-black placeholder-black focus:ring-2 focus:ring-black focus:outline-none"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />

          <button
            onClick={addBookmark}
            disabled={loading}
            className="w-full rounded-lg bg-black text-white py-2 font-medium hover:bg-gray-800 transition disabled:opacity-50"
          >
            {loading ? 'Adding...' : 'Add Bookmark'}
          </button>
        </div>

        {/* List */}
        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          <h2 className="font-semibold mb-3">🔖 Your saved bookmarks</h2>

          {filteredBookmarks.length === 0 ? (
            <p className="text-center text-gray-500 text-sm py-6">
              No bookmarks found 😅
            </p>
          ) : (
            <ul className="space-y-2">
              {filteredBookmarks.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border rounded-lg p-3 hover:bg-gray-50"
                >
                  <a
                    href={b.url}
                    target="_blank"
                    className="text-blue-600 hover:underline break-all font-medium"
                  >
                    {b.title}
                  </a>

                  <button
                    onClick={() => deleteBookmark(b.id)}
                    className="text-xs sm:text-sm text-red-500 hover:text-red-700"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  )
}
