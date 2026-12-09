'use client'

import { LoadingMarker } from '@/app/components/LoadingOverlay';
import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Star,
  StarOff,
  Search,
  FileText,
  Image as ImageIcon,
  X,
  Save,
  Upload,
} from 'lucide-react'
import Image from 'next/image'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toast } from 'sonner'

interface Blog {
  id: string
  title: string
  slug: string
  content: string
  excerpt: string | null
  imageUrl: string | null
  tags: string[]
  category: string | null
  authorId: string
  isPublished: boolean
  isFeatured: boolean
  viewCount: number
  createdAt: string
  updatedAt: string
  author: {
    firstName: string
    lastName: string
    image: string | null
    professionalProfile?: {
      businessName: string | null
    }
  }
}

const BLOG_CATEGORIES = [
  { value: 'STREET_STYLE', label: 'Street Style' },
  { value: 'SUSTAINABLE_FASHION', label: 'Sustainable Fashion' },
  { value: 'DESIGNER_SPOTLIGHT', label: 'Designer Spotlight' },
  { value: 'ACCESSORIES', label: 'Accessories' },
  { value: 'FASHION_TECH', label: 'Fashion Tech' },
  { value: 'VINTAGE_REVIVAL', label: 'Vintage Revival' },
]

interface BlogFormData {
  title: string
  slug: string
  content: string
  excerpt: string
  imageUrl: string
  tags: string[]
  category: string
  isPublished: boolean
  isFeatured: boolean
}

const getDefaultBlog = (): BlogFormData => {
  return {
    title: '',
    slug: '',
    content: '',
    excerpt: '',
    imageUrl: '',
    tags: [],
    category: '',
    isPublished: false,
    isFeatured: false,
  }
}

export default function BlogsManagement() {
  const [blogs, setBlogs] = useState<Blog[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedBlog, setSelectedBlog] = useState<Blog | null>(null)
  const [formData, setFormData] = useState<BlogFormData>(getDefaultBlog())
  const [tagInput, setTagInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchBlogs()
  }, [])

  const fetchBlogs = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/blogs?dashboard=true&limit=100')
      const data = await res.json()
      setBlogs(data.blogs || [])
    } catch {
      toast.error('Failed to load blogs')
    } finally {
      setLoading(false)
    }
  }

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  const handleTitleChange = (title: string) => {
    setFormData((prev) => ({
      ...prev,
      title,
      slug: selectedBlog ? prev.slug : generateSlug(title),
    }))
  }

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData((prev) => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()],
      }))
      setTagInput('')
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((tag) => tag !== tagToRemove),
    }))
  }

  const openCreateDialog = () => {
    setSelectedBlog(null)
    setFormData(getDefaultBlog())
    setImageFile(null)
    setImagePreview(null)
    setIsDialogOpen(true)
  }

  const openEditDialog = (blog: Blog) => {
    setSelectedBlog(blog)
    setFormData({
      title: blog.title,
      slug: blog.slug,
      content: blog.content,
      excerpt: blog.excerpt || '',
      imageUrl: blog.imageUrl || '',
      tags: (blog.tags || []) as string[],
      category: blog.category || '',
      isPublished: blog.isPublished,
      isFeatured: blog.isFeatured,
    })
    setImageFile(null)
    setImagePreview(blog.imageUrl || null)
    setIsDialogOpen(true)
  }

  const openDeleteDialog = (blog: Blog) => {
    setSelectedBlog(blog)
    setIsDeleteDialogOpen(true)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file')
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image must be less than 5MB')
        return
      }
      setImageFile(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const uploadImage = async (file: File): Promise<string> => {
    const uploadForm = new FormData()
    uploadForm.append('file', file)
    uploadForm.append('bucket', 'images')
    uploadForm.append('folder', 'blogs')

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: uploadForm,
    })

    if (!res.ok) {
      const error = await res.json()
      throw new Error(error.error || 'Failed to upload image')
    }

    const data = await res.json()
    return data.url
  }

  const handleSave = async () => {
    if (!formData.title || !formData.slug || !formData.content) {
      toast.error('Please fill in all required fields')
      return
    }

    try {
      setSaving(true)

      let imageUrl = formData.imageUrl

      if (imageFile) {
        setUploading(true)
        try {
          imageUrl = await uploadImage(imageFile)
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Failed to upload image')
          return
        } finally {
          setUploading(false)
        }
      }

      const url = selectedBlog ? `/api/blogs/${selectedBlog.id}` : '/api/blogs'
      const method = selectedBlog ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          imageUrl,
          category: formData.category || null,
        }),
      })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to save blog')
      }

      toast.success(selectedBlog ? 'Blog updated successfully' : 'Blog created successfully')
      setIsDialogOpen(false)
      fetchBlogs()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save blog')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedBlog) return

    try {
      setSaving(true)
      const res = await fetch(`/api/blogs/${selectedBlog.id}`, {
        method: 'DELETE',
      })

      if (!res.ok) throw new Error('Failed to delete blog')

      toast.success('Blog deleted successfully')
      setIsDeleteDialogOpen(false)
      setSelectedBlog(null)
      fetchBlogs()
    } catch {
      toast.error('Failed to delete blog')
    } finally {
      setSaving(false)
    }
  }

  const togglePublish = async (blog: Blog) => {
    try {
      const res = await fetch(`/api/blogs/${blog.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !blog.isPublished }),
      })

      if (!res.ok) throw new Error('Failed to update blog')

      toast.success(blog.isPublished ? 'Blog unpublished' : 'Blog published')
      fetchBlogs()
    } catch {
      toast.error('Failed to update blog')
    }
  }

  const toggleFeatured = async (blog: Blog) => {
    try {
      const res = await fetch(`/api/blogs/${blog.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFeatured: !blog.isFeatured }),
      })

      if (!res.ok) throw new Error('Failed to update blog')

      toast.success(blog.isFeatured ? 'Blog unfeatured' : 'Blog featured')
      fetchBlogs()
    } catch {
      toast.error('Failed to update blog')
    }
  }

  const filteredBlogs = blogs.filter(
    (blog) =>
      blog.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      blog.excerpt?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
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
        <div className="h-72 rounded-3xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    )
  }

  const publishedCount = blogs.filter((b) => b.isPublished).length
  const draftsCount = blogs.length - publishedCount
  const featuredCount = blogs.filter((b) => b.isFeatured).length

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
              Editorial Desk
            </p>
            <h1 className="font-serif text-xl sm:text-2xl text-slate-900 tracking-tight mt-0.5">
              Official Blog
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Create, publish, and feature TrendiZip official fashion stories and editorial spotlights.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_10px_24px_-8px_rgba(37,99,235,0.6)] transition-all self-start sm:self-center cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Blog Post</span>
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
              Total Posts
            </span>
            <FileText className="h-4 w-4 text-sky-200" />
          </div>
          <p className="relative z-10 mt-2 text-2xl sm:text-3xl font-bold tabular-nums">
            {blogs.length}
          </p>
          <p className="relative z-10 text-[11px] text-sky-100/80 mt-1 tabular-nums">
            {publishedCount} live · {draftsCount} draft
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Published
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {publishedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Visible to readers</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Drafts
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <EyeOff className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {draftsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Unpublished drafts</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Featured
            </span>
            <span className="h-8 w-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Star className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {featuredCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Highlighted stories</p>
        </div>
      </section>

      {/* Search and Table */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Search blog posts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 text-xs rounded-full border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
            />
          </div>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {filteredBlogs.length} {filteredBlogs.length === 1 ? 'post' : 'posts'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="text-[10px] font-mono uppercase tracking-wider bg-[#F8FAFC] border-b border-slate-200/80">
                <TableHead className="w-[320px] text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Title
                </TableHead>
                <TableHead className="text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Category
                </TableHead>
                <TableHead className="text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Status
                </TableHead>
                <TableHead className="text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Views
                </TableHead>
                <TableHead className="text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Created
                </TableHead>
                <TableHead className="text-right text-[10px] py-3 px-4 text-slate-500 font-semibold">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBlogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-xs text-slate-400">
                    No blog posts found
                  </TableCell>
                </TableRow>
              ) : (
                filteredBlogs.map((blog) => (
                  <TableRow key={blog.id} className="text-xs hover:bg-[#F8FAFC]/80 transition-colors">
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {blog.imageUrl ? (
                          <Image
                            src={blog.imageUrl}
                            alt={blog.title}
                            width={36}
                            height={36}
                            className="w-9 h-9 rounded-xl object-cover border border-slate-200/80 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] flex items-center justify-center border border-slate-200/80 shrink-0">
                            <ImageIcon className="h-4 w-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 line-clamp-1">{blog.title}</p>
                          <p className="text-[11px] text-slate-400 line-clamp-1">
                            {blog.excerpt || 'No excerpt'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      {blog.category ? (
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                          {BLOG_CATEGORIES.find((c) => c.value === blog.category)?.label ||
                            blog.category}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        {blog.isPublished ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-semibold px-2.5 py-0.5">
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#F8FAFC] text-slate-600 border border-slate-200/80 text-[10px] font-semibold px-2.5 py-0.5">
                            Draft
                          </span>
                        )}
                        {blog.isFeatured && (
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 px-4 font-mono text-[11px] text-slate-700 tabular-nums">
                      {blog.viewCount.toLocaleString()}
                    </TableCell>
                    <TableCell className="py-3 px-4 text-[11px] font-mono text-slate-500 tabular-nums">
                      {formatDate(blog.createdAt)}
                    </TableCell>
                    <TableCell className="text-right py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                          onClick={() => togglePublish(blog)}
                          title={blog.isPublished ? 'Unpublish' : 'Publish'}
                        >
                          {blog.isPublished ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                          onClick={() => toggleFeatured(blog)}
                          title={blog.isFeatured ? 'Unfeature' : 'Feature'}
                        >
                          {blog.isFeatured ? (
                            <StarOff className="h-3.5 w-3.5" />
                          ) : (
                            <Star className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                          onClick={() => openEditDialog(blog)}
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteDialog(blog)}
                          className="h-8 w-8 rounded-full inline-flex items-center justify-center text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Sapphire-Header Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border-slate-200 p-0 overflow-hidden bg-white [&>button]:text-white/80 [&>button]:hover:text-white">
          <div className="bg-gradient-to-br from-[#081226] via-[#132C6E] to-[#2563EB] p-5 sm:p-6 text-white shrink-0">
            <DialogHeader className="text-left space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-200">
                Editorial Composer
              </p>
              <DialogTitle className="font-serif text-xl font-normal text-white">
                {selectedBlog ? 'Edit Blog Post' : 'Create New Blog Post'}
              </DialogTitle>
              <DialogDescription className="text-xs text-sky-100/85">
                {selectedBlog
                  ? 'Update your blog post details below.'
                  : 'Create a new official TrendiZip blog post.'}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
            {/* Title & Slug */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="title" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                  Title *
                </Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Enter blog title"
                  className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                  Slug *
                </Label>
                <Input
                  id="slug"
                  value={formData.slug}
                  onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  placeholder="blog-post-url-slug"
                  className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                />
                <p className="text-[11px] font-mono text-slate-400">
                  URL: /blog/{formData.slug || 'your-slug'}
                </p>
              </div>
            </div>

            {/* Cover Image */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Cover Image
              </Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 rounded-2xl bg-[#F8FAFC] p-6 cursor-pointer hover:border-[#2563EB] hover:bg-[#EFF6FF]/40 transition-colors"
              >
                {imagePreview ? (
                  <div className="relative">
                    <Image
                      src={imagePreview}
                      alt="Preview"
                      width={800}
                      height={400}
                      className="w-full h-48 object-cover rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setImageFile(null)
                        setImagePreview(null)
                        setFormData((prev) => ({ ...prev, imageUrl: '' }))
                      }}
                      className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white rounded-full hover:bg-rose-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <p className="text-center text-xs text-slate-500 mt-2">Click to change image</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700">Click to upload cover image</p>
                    <p className="text-[11px] text-slate-400">PNG, JPG, WEBP up to 5MB</p>
                  </div>
                )}
              </div>
              {uploading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <LoadingMarker />
                  Uploading image...
                </div>
              )}
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Category
              </Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, category: value }))}
              >
                <SelectTrigger className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {BLOG_CATEGORIES.map((category) => (
                    <SelectItem key={category.value} value={category.value} className="text-xs">
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Excerpt */}
            <div className="space-y-1.5">
              <Label htmlFor="excerpt" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Excerpt
              </Label>
              <Textarea
                id="excerpt"
                value={formData.excerpt}
                onChange={(e) => setFormData((prev) => ({ ...prev, excerpt: e.target.value }))}
                placeholder="Brief summary of the blog post..."
                rows={2}
                className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            {/* Content */}
            <div className="space-y-1.5">
              <Label htmlFor="content" className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Content *
              </Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Write your blog content here..."
                rows={8}
                className="text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-500">
                Tags
              </Label>
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  placeholder="Add a tag"
                  className="h-9 text-xs rounded-xl border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="h-9 px-4 rounded-full border border-slate-200 bg-white hover:bg-[#EFF6FF] hover:text-[#2563EB] hover:border-blue-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  Add
                </button>
              </div>
              {formData.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {formData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-blue-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Publish & Feature Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
                <Label htmlFor="isPublished" className="text-xs font-semibold text-slate-800">
                  Publish immediately
                </Label>
                <Switch
                  id="isPublished"
                  checked={formData.isPublished}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, isPublished: checked }))
                  }
                />
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] px-4 py-3">
                <Label htmlFor="isFeatured" className="text-xs font-semibold text-slate-800">
                  Featured post
                </Label>
                <Switch
                  id="isFeatured"
                  checked={formData.isFeatured}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, isFeatured: checked }))
                  }
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-5 sm:px-6 border-t border-slate-100 bg-white shrink-0 flex gap-2 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsDialogOpen(false)}
              className="h-10 px-5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-10 px-6 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-[0_8px_18px_-6px_rgba(37,99,235,0.55)] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <LoadingMarker />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>{selectedBlog ? 'Update' : 'Create'} Post</span>
                </>
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-slate-200 p-6 bg-white">
          <DialogHeader className="text-left space-y-2">
            <div className="h-10 w-10 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 className="h-4 w-4" />
            </div>
            <DialogTitle className="font-serif text-xl font-normal text-slate-900">
              Delete Blog Post
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to delete &quot;{selectedBlog?.title}&quot;? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsDeleteDialogOpen(false)}
              className="flex-1 h-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="flex-1 h-10 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <LoadingMarker />
                  <span>Deleting...</span>
                </>
              ) : (
                'Delete'
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
