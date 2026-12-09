'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect } from 'react'
import { Trash2, AlertTriangle, FileText, Star, Flag, RefreshCw, CheckCircle2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'

interface Blog {
  id: string
  title: string
  author: {
    firstName: string
    lastName: string
  }
  isPublished: boolean
  createdAt: string
  viewCount: number
}

interface Review {
  id: string
  user: {
    firstName: string
    lastName: string
  }
  targetType: string
  rating: number
  comment?: string
  createdAt: string
}

interface ReportedContent {
  id: string
  reporter: {
    firstName: string
    lastName: string
  }
  contentType: string
  reason: string
  status: string
  createdAt: string
}

export default function ContentModeration() {
  const [blogs, setBlogs] = useState<Blog[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [reports, setReports] = useState<ReportedContent[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchContentData(false)
  }, [])

  const fetchContentData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      else setLoading(true)

      // Fetch blogs
      const blogsRes = await fetch('/api/blogs?dashboard=true')
      const blogsData = await blogsRes.json()
      setBlogs(blogsData.blogs || [])

      // Fetch reviews
      const reviewsRes = await fetch('/api/reviews?limit=50')
      const reviewsData = await reviewsRes.json()
      setReviews(reviewsData.reviews || [])

      // Fetch reported content
      const reportsRes = await fetch('/api/reported-content')
      const reportsData = await reportsRes.json()
      setReports(reportsData.reports || [])
    } catch {
      toast.error('Failed to load content data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleBlogAction = async (blogId: string, action: 'publish' | 'unpublish' | 'delete') => {
    try {
      const response = await fetch(`/api/blogs/${blogId}`, {
        method: action === 'delete' ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: action === 'publish' }),
      })

      if (!response.ok) throw new Error('Failed to update blog')

      toast.success(`Blog ${action}d successfully`)
      fetchContentData(true)
    } catch {
      toast.error('Failed to update blog')
    }
  }

  const handleReviewAction = async (reviewId: string) => {
    try {
      const response = await fetch(`/api/reviews/${reviewId}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete review')

      toast.success('Review deleted successfully')
      fetchContentData(true)
    } catch {
      toast.error('Failed to delete review')
    }
  }

  const handleReportAction = async (reportId: string, action: 'resolve' | 'reject') => {
    try {
      const response = await fetch(`/api/reported-content/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: action === 'resolve' ? 'RESOLVED' : 'REJECTED' }),
      })

      if (!response.ok) throw new Error('Failed to update report')

      toast.success(`Report ${action}d successfully`)
      fetchContentData(true)
    } catch {
      toast.error('Failed to update report')
    }
  }

  if (loading) {
    return (
      <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5">
        <LoadingMarker />
        <div className="h-28 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-28 rounded-3xl animate-pulse ${
                i === 0 ? 'bg-slate-200/70' : 'bg-white border border-slate-200/80'
              }`}
            />
          ))}
        </div>
        <div className="h-64 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    )
  }

  const publishedCount = blogs.filter((b) => b.isPublished).length
  const pendingReportsCount = reports.filter((r) => r.status === 'PENDING').length

  return (
    <div className="w-full max-w-7xl mx-auto p-3.5 sm:p-6 space-y-5 pb-8 font-sans">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_32px_-18px_rgba(37,99,235,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#2563EB]/[0.07] blur-3xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2563EB]">
              Trust &amp; Safety
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Content Moderation
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Monitor and moderate user-generated blogs, customer reviews, and flagged content across the platform.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchContentData(true)}
            disabled={refreshing}
            aria-label="Refresh content moderation"
            title="Refresh content moderation"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-slate-200/90 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-center"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
            <span>Refresh Queue</span>
          </button>
        </div>
      </section>

      {/* Bento KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="relative overflow-hidden rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-4 sm:p-5 text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.55)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-400/25 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200/90">
              Total Blogs
            </span>
            <FileText className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {blogs.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1 tabular-nums">
            {publishedCount} published · {blogs.length - publishedCount} draft
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Published
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {publishedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Live editorial stories</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Reviews
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Star className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {reviews.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Shopper feedback entries</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pending Reports
            </span>
            <span className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Flag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-rose-600 tabular-nums">
            {pendingReportsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {reports.length} total flags
          </p>
        </div>
      </section>

      <Tabs defaultValue="blogs" className="space-y-4">
        <TabsList className="bg-white p-1.5 rounded-full h-auto border border-slate-200/80 inline-flex flex-wrap gap-1 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.08)]">
          <TabsTrigger
            value="blogs"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="tabular-nums">Blogs ({blogs.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="reviews"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Star className="h-3.5 w-3.5" />
            <span className="tabular-nums">Reviews ({reviews.length})</span>
          </TabsTrigger>
          <TabsTrigger
            value="reports"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full text-slate-600 data-[state=active]:bg-[#2563EB] data-[state=active]:text-white data-[state=active]:shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-all"
          >
            <Flag className="h-3.5 w-3.5" />
            <span className="tabular-nums">Reports ({reports.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="blogs" className="space-y-3">
          <div className="space-y-3">
            {blogs.map((blog) => (
              <div
                key={blog.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-slate-900 tracking-tight truncate max-w-md">
                      {blog.title}
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                        blog.isPublished
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : 'bg-[#F8FAFC] text-slate-600 border-slate-200/80'
                      }`}
                    >
                      {blog.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    by {blog.author.firstName} {blog.author.lastName} · {blog.viewCount.toLocaleString()} views ·{' '}
                    {new Date(blog.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => handleBlogAction(blog.id, blog.isPublished ? 'unpublish' : 'publish')}
                    className="h-8 px-3.5 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    {blog.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlogAction(blog.id, 'delete')}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete blog"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {blogs.length === 0 && (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200/90 text-slate-500 text-xs">
                No blogs found
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="reviews" className="space-y-3">
          <div className="space-y-3">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-900">
                      {review.user.firstName} {review.user.lastName}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase text-[#1D4ED8]">
                      {review.targetType}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-xs text-slate-600 leading-relaxed rounded-2xl bg-[#F8FAFC] border border-slate-200/70 px-3.5 py-2.5">
                      {review.comment}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {new Date(review.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleReviewAction(review.id)}
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors shrink-0 self-end sm:self-auto cursor-pointer"
                  title="Delete review"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {reviews.length === 0 && (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200/90 text-slate-500 text-xs">
                No reviews found
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="reports" className="space-y-3">
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report.id}
                className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:border-blue-200 transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="h-6 w-6 rounded-full bg-amber-50 text-amber-600 inline-flex items-center justify-center shrink-0">
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-slate-900">
                      Reported by {report.reporter.firstName} {report.reporter.lastName}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase text-[#1D4ED8]">
                      {report.contentType}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                        report.status === 'PENDING'
                          ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                          : report.status === 'RESOLVED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                            : 'bg-[#F8FAFC] text-slate-600 border-slate-200/80'
                      }`}
                    >
                      {report.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed rounded-2xl bg-[#F8FAFC] border border-slate-200/70 px-3.5 py-2.5">
                    {report.reason}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {new Date(report.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {report.status === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleReportAction(report.id, 'resolve')}
                      className="h-8 px-3.5 rounded-full border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportAction(report.id, 'reject')}
                      className="h-8 px-3.5 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
            {reports.length === 0 && (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200/90 text-slate-500 text-xs">
                No reported content found
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
