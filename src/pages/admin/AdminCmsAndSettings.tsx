import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  MessageCircle,
  Paperclip,
  Plus,
  Printer,
  Send,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { apiFetch, formatMoney } from '../../lib/api';
import { RichTextEditor } from '../../components/RichTextEditor';
import { SmartImage } from '../../components/SEOHead';

// ============================================================================
// 1. BUILT-IN VISUAL CMS, BLOG, WEBSITE PAGES, MEDIA LIBRARY & SEO ENGINE
// ============================================================================
export function AdminCmsPage() {
  const { notify, refreshBootstrap } = useStore();
  const [cmsTab, setCmsTab] = useState<'posts' | 'pages' | 'media' | 'seo'>('posts');

  // Blog posts state
  const [posts, setPosts] = useState<any[]>([]);
  const [postCategories, setPostCategories] = useState<any[]>([]);
  const [postSearch, setPostSearch] = useState('');
  const [newPostCat, setNewPostCat] = useState('');

  // Post Editor
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pExcerpt, setPExcerpt] = useState('');
  const [pContent, setPContent] = useState('');
  const [pFeaturedImg, setPFeaturedImg] = useState('');
  const [pFeaturedAlt, setPFeaturedAlt] = useState('');
  const [pCatId, setPCatId] = useState('');
  const [pTags, setPTags] = useState('');
  const [pAuthor, setPAuthor] = useState('Original Maal Editorial');
  const [pStatus, setPStatus] = useState<'draft' | 'published' | 'scheduled'>('published');
  const [pPublishedAt, setPPublishedAt] = useState('');
  const [pSeoTitle, setPSeoTitle] = useState('');
  const [pMetaDesc, setPMetaDesc] = useState('');
  const [pCanonical, setPCanonical] = useState('');

  // Website Pages state
  const [pages, setPages] = useState<any[]>([]);
  const [editingPage, setEditingPage] = useState<any | null>(null);
  const [pageModalOpen, setPageModalOpen] = useState(false);
  const [pgTitle, setPgTitle] = useState('');
  const [pgSlug, setPgSlug] = useState('');
  const [pgTemplate, setPgTemplate] = useState('default');
  const [pgStatus, setPgStatus] = useState<'published' | 'draft'>('published');
  const [pgContent, setPgContent] = useState('');
  const [pgSeoTitle, setPgSeoTitle] = useState('');
  const [pgMetaDesc, setPgMetaDesc] = useState('');

  // Media library state
  const [media, setMedia] = useState<any[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // SEO robots.txt state
  const [robotsTxt, setRobotsTxt] = useState('');

  const loadCms = useCallback(async () => {
    try {
      const [postsRes, pagesRes, mediaRes, bootRes] = await Promise.all([
        apiFetch('/api/admin/posts'),
        apiFetch('/api/admin/pages'),
        apiFetch('/api/admin/media'),
        apiFetch('/api/store/bootstrap'),
      ]);
      setPosts(postsRes.posts || []);
      setPostCategories(postsRes.categories || []);
      setPages(pagesRes.pages || []);
      setMedia(mediaRes.media || []);
      setRobotsTxt(bootRes.settings?.robotsTxt || '');
    } catch (err: any) {
      notify(err.message || 'Unable to load CMS data', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadCms();
  }, [loadCms]);

  const openNewPost = () => {
    setEditingPost(null);
    setPTitle('');
    setPSlug('');
    setPExcerpt('');
    setPContent('<h2>Editorial Subheading</h2><p>Start writing rich content with tables, images, video embeds, and internal product links...</p>');
    setPFeaturedImg('');
    setPFeaturedAlt('');
    setPCatId(postCategories[0]?.id || '');
    setPTags('Design, Architecture');
    setPAuthor('Original Maal Editorial');
    setPStatus('published');
    setPPublishedAt('');
    setPSeoTitle('');
    setPMetaDesc('');
    setPCanonical('');
    setPostModalOpen(true);
  };

  const openEditPost = (post: any) => {
    setEditingPost(post);
    setPTitle(post.title);
    setPSlug(post.slug);
    setPExcerpt(post.excerpt || '');
    setPContent(post.content_html || '');
    setPFeaturedImg(post.featured_image_url || '');
    setPFeaturedAlt(post.featured_image_alt || '');
    setPCatId(post.category_id || '');
    setPTags((post.tags || []).join(', '));
    setPAuthor(post.author_name || 'Original Maal Editorial');
    setPStatus(post.status || 'published');
    setPPublishedAt(post.published_at ? post.published_at.slice(0, 16) : '');
    setPSeoTitle(post.seo_title || post.title);
    setPMetaDesc(post.meta_description || post.excerpt || '');
    setPCanonical(post.canonical_url || '');
    setPostModalOpen(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: pTitle,
        slug: pSlug || undefined,
        excerpt: pExcerpt,
        contentHtml: pContent,
        featuredImageUrl: pFeaturedImg,
        featuredImageAlt: pFeaturedAlt || pTitle,
        categoryId: pCatId || null,
        tags: pTags.split(',').map((t) => t.trim()).filter(Boolean),
        authorName: pAuthor,
        status: pStatus,
        publishedAt: pPublishedAt ? new Date(pPublishedAt).toISOString() : undefined,
        seoTitle: pSeoTitle || pTitle,
        metaDescription: pMetaDesc || pExcerpt,
        canonicalUrl: pCanonical,
      };

      if (editingPost) {
        await apiFetch(`/api/admin/posts/${editingPost.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify('Blog post updated', 'success');
      } else {
        await apiFetch('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        notify('Blog post published to journal', 'success');
      }
      setPostModalOpen(false);
      await loadCms();
    } catch (err: any) {
      notify(err.message || 'Unable to save blog post', 'error');
    }
  };

  const openNewPage = () => {
    setEditingPage(null);
    setPgTitle('');
    setPgSlug('');
    setPgTemplate('default');
    setPgStatus('published');
    setPgContent('<h2>Page Overview</h2><p>Compose policy, FAQ, or brand story content here.</p>');
    setPgSeoTitle('');
    setPgMetaDesc('');
    setPageModalOpen(true);
  };

  const openEditPage = (pg: any) => {
    setEditingPage(pg);
    setPgTitle(pg.title);
    setPgSlug(pg.slug);
    setPgTemplate(pg.template || 'default');
    setPgStatus(pg.status || 'published');
    setPgContent(pg.content_html || '');
    setPgSeoTitle(pg.seo_title || pg.title);
    setPgMetaDesc(pg.meta_description || '');
    setPageModalOpen(true);
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: pgTitle,
        slug: pgSlug || undefined,
        template: pgTemplate,
        status: pgStatus,
        contentHtml: pgContent,
        seoTitle: pgSeoTitle || pgTitle,
        metaDescription: pgMetaDesc,
      };
      if (editingPage) {
        await apiFetch(`/api/admin/pages/${editingPage.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify('Website page saved', 'success');
      } else {
        await apiFetch('/api/admin/pages', { method: 'POST', body: JSON.stringify(payload) });
        notify('New website page created', 'success');
      }
      setPageModalOpen(false);
      await loadCms();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Unable to save page', 'error');
    }
  };

  const handleMediaUpload = async (file: File) => {
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('altText', file.name);
      await apiFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      notify('Asset uploaded to Media Library', 'success');
      await loadCms();
    } catch (err: any) {
      notify(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveRobots = async () => {
    try {
      await apiFetch('/api/admin/settings/store', {
        method: 'PUT',
        body: JSON.stringify({ robotsTxt }),
      });
      notify('robots.txt directives updated', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not update robots.txt', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
            Visual CMS, Editorial Blog &amp; SEO
          </h1>
          <p className="text-xs text-[#132235]/65 mt-0.5">
            WordPress-grade visual Tiptap editor for blog posts, static pages, media library assets, sitemaps, and Schema.org JSON-LD.
          </p>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 bg-[#D6E6F2]/50 border border-[#D6E6F2] p-1 rounded-xl overflow-x-auto max-w-full scrollbar-none">
          {[
            { id: 'posts', label: `Blog Posts (${posts.length})` },
            { id: 'pages', label: `Website Pages (${pages.length})` },
            { id: 'media', label: `Media Library (${media.length})` },
            { id: 'seo', label: 'SEO & Sitemap' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCmsTab(t.id as any)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                cmsTab === t.id ? 'bg-[#6EB8E1] text-[#132235] font-bold shadow-xs' : 'text-[#132235]/70 hover:text-[#132235]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: BLOG POSTS */}
      {cmsTab === 'posts' && (
        <div className="space-y-4">
          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <input
                type="search"
                value={postSearch}
                onChange={(e) => setPostSearch(e.target.value)}
                placeholder="Search posts..."
                className="px-3.5 py-2 text-xs bg-[#D6E6F2]/30 border border-[#D6E6F2] text-[#132235] rounded-xl w-full sm:w-64 focus:outline-none focus:border-[#6EB8E1]"
              />
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <input
                  type="text"
                  value={newPostCat}
                  onChange={(e) => setNewPostCat(e.target.value)}
                  placeholder="New blog category"
                  className="flex-1 sm:flex-initial min-w-0 px-3 py-2 text-xs border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newPostCat.trim()) return;
                    await apiFetch('/api/admin/post-categories', {
                      method: 'POST',
                      body: JSON.stringify({ name: newPostCat.trim() }),
                    });
                    setNewPostCat('');
                    loadCms();
                  }}
                  className="px-3 py-2 text-xs font-semibold bg-[#D6E6F2] hover:bg-[#C8ABE6]/60 text-[#132235] rounded-xl cursor-pointer transition-colors shrink-0"
                >
                  + Category
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewPost}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Compose New Blog Post
            </button>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-xs">
              <thead>
                <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/70 text-left">
                  <th className="p-3.5">Article</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Author</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Views</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E6F2]/60">
                {posts
                  .filter((p) => p.title.toLowerCase().includes(postSearch.toLowerCase()))
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                      <td className="p-3.5">
                        <p className="font-semibold text-[#132235]">{p.title}</p>
                        <Link to={`/blog/${p.slug}`} target="_blank" className="text-[11px] text-[#1B6B99] hover:underline">
                          /blog/{p.slug}
                        </Link>
                      </td>
                      <td className="p-3.5 text-[#132235]/75">{p.category_name || 'Editorial'}</td>
                      <td className="p-3.5 text-[#132235]/75">{p.author_name}</td>
                      <td className="p-3.5 capitalize font-semibold text-[#132235]">{p.status}</td>
                      <td className="p-3.5 text-right font-mono tabular-nums text-[#132235]">{p.view_count}</td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPost(p)}
                            className="p-1.5 text-[#132235]/70 hover:text-[#1B6B99] cursor-pointer"
                            title="Open Visual Editor"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/posts/${p.id}/duplicate`, { method: 'POST' });
                              notify('Post duplicated as draft', 'info');
                              loadCms();
                            }}
                            className="p-1.5 text-[#132235]/70 hover:text-[#1B6B99] cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/posts/${p.id}`, { method: 'DELETE' });
                              notify('Post removed', 'info');
                              loadCms();
                            }}
                            className="p-1.5 text-[#132235]/45 hover:text-rose-600 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WEBSITE PAGES */}
      {cmsTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewPage}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create Website Page
            </button>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-xs">
              <thead>
                <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/70 text-left">
                  <th className="p-3.5">Page Title</th>
                  <th className="p-3.5">Route Slug</th>
                  <th className="p-3.5">Template</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E6F2]/60">
                {pages.map((pg) => (
                  <tr key={pg.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                    <td className="p-3.5 font-semibold text-[#132235]">{pg.title}</td>
                    <td className="p-3.5 font-mono text-[#1B6B99]">
                      <Link to={`/page/${pg.slug}`} target="_blank" className="hover:underline">
                        /page/{pg.slug}
                      </Link>
                    </td>
                    <td className="p-3.5 capitalize text-[#132235]/75">{pg.template}</td>
                    <td className="p-3.5 capitalize font-semibold text-[#1B6B99]">{pg.status}</td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPage(pg)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#D6E6F2] hover:bg-[#6EB8E1] text-[#132235] rounded-lg cursor-pointer transition-colors"
                        >
                          Edit Content
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/pages/${pg.id}`, { method: 'DELETE' });
                            loadCms();
                            refreshBootstrap();
                          }}
                          className="p-1.5 text-[#132235]/45 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MEDIA LIBRARY */}
      {cmsTab === 'media' && (
        <div className="space-y-4">
          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#132235]">Central Media &amp; Asset Library</h2>
              <p className="text-xs text-[#132235]/65">
                Reusable across products, blog posts, and pages. Automatically syncs with Supabase Storage when configured.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              {uploadingMedia ? 'Uploading...' : 'Upload Media Asset'}
              <input
                type="file"
                accept="image/*,video/*,application/pdf"
                onChange={(e) => e.target.files?.[0] && handleMediaUpload(e.target.files[0])}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {media.map((m) => (
              <div key={m.id} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-square bg-[#D6E6F2]/35">
                  <SmartImage src={m.file_url} alt={m.alt_text || m.file_name} className="w-full h-full object-cover" />
                </div>
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between text-xs">
                  <p className="font-medium text-[#132235] truncate" title={m.file_name}>
                    {m.file_name}
                  </p>
                  <div className="flex items-center justify-between pt-1 border-t border-[#D6E6F2]/70">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(m.file_url);
                        notify('Asset URL copied to clipboard', 'info');
                      }}
                      className="text-[11px] font-semibold text-[#1B6B99] hover:underline cursor-pointer"
                    >
                      Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/media/${m.id}`, { method: 'DELETE' });
                        loadCms();
                      }}
                      className="text-[#132235]/45 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SEO & SITEMAP */}
      {cmsTab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#1B6B99]" />
              <h2 className="font-display text-base font-bold text-[#132235]">Crawler Directives (robots.txt)</h2>
            </div>
            <textarea
              rows={6}
              value={robotsTxt}
              onChange={(e) => setRobotsTxt(e.target.value)}
              className="w-full p-3 text-xs font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
            <div className="flex items-center justify-between">
              <a
                href="/robots.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B99] hover:underline"
              >
                Inspect Live /robots.txt <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={handleSaveRobots}
                className="px-4 py-2 text-xs font-bold bg-[#C8ABE6] hover:bg-[#6EB8E1] text-[#132235] rounded-xl cursor-pointer transition-colors"
              >
                Save robots.txt
              </button>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#132235]">Dynamic XML Sitemap &amp; Structured Data</h2>
            <p className="text-xs text-[#132235]/75 leading-relaxed">
              Every published product, category, blog article, and CMS page is automatically indexed in the live XML sitemap and enriched with OpenGraph tags, canonical URLs, and Schema.org JSON-LD (`Organization`, `Product`, `Article`, `BreadcrumbList`).
            </p>
            <div className="pt-2">
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors"
              >
                Open Live /sitemap.xml
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* BLOG POST FULL VISUAL EDITOR MODAL */}
      {postModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#132235]/60 overflow-y-auto p-2 sm:p-6">
          <form
            onSubmit={handleSavePost}
            className="bg-[#FFFFFF] border border-[#D6E6F2] max-w-6xl mx-auto rounded-2xl p-4 sm:p-8 space-y-6 shadow-2xl my-2 sm:my-4"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#D6E6F2]">
              <h2 className="font-display text-xl font-bold text-[#132235]">
                {editingPost ? 'Edit Journal Article' : 'Compose New Journal Article'}
              </h2>
              <button
                type="button"
                onClick={() => setPostModalOpen(false)}
                className="p-2 text-[#132235]/50 hover:text-[#132235] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-4">
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  placeholder="Article Headline *"
                  className="w-full px-4 py-2.5 text-base font-bold border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
                <textarea
                  rows={2}
                  value={pExcerpt}
                  onChange={(e) => setPExcerpt(e.target.value)}
                  placeholder="Short article excerpt / deck summary..."
                  className="w-full px-3.5 py-2 text-xs border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
                <RichTextEditor value={pContent} onChange={setPContent} />
              </div>

              <div className="lg:col-span-4 space-y-4 bg-[#D6E6F2]/35 border border-[#D6E6F2] rounded-2xl p-4">
                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Publishing Status</label>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  >
                    <option value="published">Published Immediately</option>
                    <option value="draft">Save as Draft</option>
                    <option value="scheduled">Scheduled Release</option>
                  </select>
                </div>

                {pStatus === 'scheduled' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#132235] mb-1">Publish Date &amp; Time</label>
                    <input
                      type="datetime-local"
                      value={pPublishedAt}
                      onChange={(e) => setPPublishedAt(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={pSlug}
                    onChange={(e) => setPSlug(e.target.value)}
                    placeholder="custom-article-slug"
                    className="w-full px-3 py-2 text-xs font-mono border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Category</label>
                  <select
                    value={pCatId}
                    onChange={(e) => setPCatId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  >
                    <option value="">Editorial</option>
                    {postCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Author Name</label>
                  <input
                    type="text"
                    value={pAuthor}
                    onChange={(e) => setPAuthor(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={pTags}
                    onChange={(e) => setPTags(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Featured Image URL</label>
                  <input
                    type="text"
                    value={pFeaturedImg}
                    onChange={(e) => setPFeaturedImg(e.target.value)}
                    placeholder="/src/assets/images/..."
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Featured Image Alt Text</label>
                  <input
                    type="text"
                    value={pFeaturedAlt}
                    onChange={(e) => setPFeaturedAlt(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <div className="pt-3 border-t border-[#D6E6F2] space-y-2.5">
                  <p className="text-xs font-bold text-[#132235]">SEO &amp; Canonical Metadata</p>
                  <input
                    type="text"
                    value={pSeoTitle}
                    onChange={(e) => setPSeoTitle(e.target.value)}
                    placeholder="SEO Title"
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                  <textarea
                    rows={2}
                    value={pMetaDesc}
                    onChange={(e) => setPMetaDesc(e.target.value)}
                    placeholder="Meta Description"
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                  <input
                    type="text"
                    value={pCanonical}
                    onChange={(e) => setPCanonical(e.target.value)}
                    placeholder="Canonical URL (Optional)"
                    className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
                >
                  {editingPost ? 'Save Article Changes' : 'Publish Article'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* WEBSITE PAGE VISUAL EDITOR MODAL */}
      {pageModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#132235]/60 overflow-y-auto p-2 sm:p-6">
          <form
            onSubmit={handleSavePage}
            className="bg-[#FFFFFF] border border-[#D6E6F2] max-w-5xl mx-auto rounded-2xl p-4 sm:p-8 space-y-6 shadow-2xl my-2 sm:my-4"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#D6E6F2]">
              <h2 className="font-display text-xl font-bold text-[#132235]">
                {editingPage ? `Edit Page · ${editingPage.title}` : 'Create Website Page'}
              </h2>
              <button
                type="button"
                onClick={() => setPageModalOpen(false)}
                className="p-2 text-[#132235]/50 hover:text-[#132235] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#132235] mb-1">Page Title *</label>
                <input
                  type="text"
                  required
                  value={pgTitle}
                  onChange={(e) => setPgTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Slug</label>
                <input
                  type="text"
                  value={pgSlug}
                  onChange={(e) => setPgSlug(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Layout Template</label>
                <select
                  value={pgTemplate}
                  onChange={(e) => setPgTemplate(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
                >
                  <option value="default">Standard Editorial Page</option>
                  <option value="contact">Contact Us + Ticket Form</option>
                  <option value="faq">FAQ Knowledgebase</option>
                </select>
              </div>
            </div>

            <RichTextEditor value={pgContent} onChange={setPgContent} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#D6E6F2]">
              <input
                type="text"
                value={pgSeoTitle}
                onChange={(e) => setPgSeoTitle(e.target.value)}
                placeholder="SEO Title"
                className="px-3 py-2 text-xs border border-[#D6E6F2] text-[#132235] rounded-xl"
              />
              <input
                type="text"
                value={pgMetaDesc}
                onChange={(e) => setPgMetaDesc(e.target.value)}
                placeholder="Meta Description"
                className="px-3 py-2 text-xs border border-[#D6E6F2] text-[#132235] rounded-xl"
              />
              <select
                value={pgStatus}
                onChange={(e) => setPgStatus(e.target.value as any)}
                className="px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] text-[#132235]"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPageModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#132235]/70 hover:text-[#132235] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
              >
                Save Website Page
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. ADMIN SUPPORT INBOX
// ============================================================================
export function AdminSupportPage() {
  const { notify } = useStore();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');
  const [status, setStatus] = useState('awaiting_customer');
  const [priority, setPriority] = useState('normal');

  const loadTickets = useCallback(async () => {
    const res = await apiFetch('/api/admin/tickets');
    setTickets(res.tickets || []);
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openThread = async (id: string) => {
    const res = await apiFetch(`/api/admin/tickets/${id}`);
    setSelected(res.ticket);
    setMessages(res.messages || []);
    setStatus(res.ticket.status === 'open' ? 'awaiting_customer' : res.ticket.status);
    setPriority(res.ticket.priority || 'normal');
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch(`/api/admin/tickets/${selected.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message: replyText, status, priority }),
      });
      setReplyText('');
      notify('Support reply dispatched to customer portal', 'success');
      await openThread(selected.id);
      await loadTickets();
    } catch (err: any) {
      notify(err.message || 'Reply failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Customer Support Inbox</h1>
        <p className="text-xs text-[#132235]/65 mt-0.5">
          Respond to customer inquiries, inspect order links and file attachments, and update ticket resolution states.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 space-y-2">
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => openThread(t.id)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                selected?.id === t.id ? 'border-[#6EB8E1] bg-[#D6E6F2]/45' : 'border-[#D6E6F2] hover:bg-[#D6E6F2]/20'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[#132235]/65">
                <span className="font-mono font-bold text-[#132235]">{t.ticket_number}</span>
                <span className="capitalize font-semibold text-[#1B6B99]">{String(t.status).replace(/_/g, ' ')}</span>
              </div>
              <p className="text-xs font-semibold text-[#132235] mt-1 line-clamp-1">{t.subject}</p>
              <p className="text-[11px] text-[#132235]/65 mt-0.5">
                {t.customer_name} ({t.customer_email}) {t.order_number ? `· ${t.order_number}` : ''}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 min-h-[420px] flex flex-col justify-between">
          {!selected ? (
            <div className="my-auto text-center text-xs text-[#132235]/60 py-16">
              Select a customer ticket from the left inbox to inspect and reply.
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="pb-4 border-b border-[#D6E6F2]">
                  <p className="text-xs text-[#132235]/65 break-words">
                    <span className="font-mono font-bold text-[#132235]">{selected.ticket_number}</span> ·{' '}
                    {selected.customer_name} ({selected.customer_email})
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#132235] mt-0.5">{selected.subject}</h2>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl text-xs space-y-1 ${
                        m.sender_role === 'admin'
                          ? 'bg-[#C8ABE6]/30 border border-[#C8ABE6] ml-2 sm:ml-6'
                          : 'bg-[#D6E6F2]/40 border border-[#D6E6F2] mr-2 sm:mr-6'
                      }`}
                    >
                      <div className="flex flex-wrap justify-between gap-1 text-[11px] text-[#132235]/65">
                        <strong className="text-[#132235]">{m.sender_name}</strong>
                        <span className="font-mono tabular-nums">{new Date(m.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-[#132235]/85 whitespace-pre-wrap">{m.message}</p>
                      {m.attachments?.map((a: any, i: number) => (
                        <a
                          key={i}
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B99] underline"
                        >
                          <Paperclip className="w-3 h-3" /> {a.name}
                        </a>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleReply} className="pt-4 mt-4 border-t border-[#D6E6F2] space-y-3">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write response to customer (or leave empty to update ticket status only)..."
                  className="w-full px-3.5 py-2 text-xs border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg bg-[#FFFFFF] text-[#132235]"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="awaiting_customer">Awaiting Customer</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg bg-[#FFFFFF] text-[#132235]"
                    >
                      <option value="low">Low Priority</option>
                      <option value="normal">Normal Priority</option>
                      <option value="high">High Priority</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send &amp; Update Ticket
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. LIVE DATABASE ANALYTICS & EXPORTABLE REPORTS
// ============================================================================
export function AdminAnalyticsPage() {
  const { settings } = useStore();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/api/admin/analytics').then(setData).catch(() => {});
  }, []);

  const exportAnalyticsCsv = () => {
    if (!data) return;
    const s = data.summary;
    const csv = [
      'Metric,Value',
      `Total Revenue,${s.totalRevenue}`,
      `Daily Sales (24h),${s.dailySales}`,
      `Weekly Sales (7d),${s.weeklySales}`,
      `Monthly Sales (30d),${s.monthlySales}`,
      `Yearly Sales (365d),${s.yearlySales}`,
      `Total Orders,${s.totalOrders}`,
      `Average Order Value,${s.avgOrderValue}`,
      `Conversion Rate %,${s.conversionRatePercent}`,
      `New Customers,${s.newCustomersCount}`,
      `Returning Customers,${s.returningCustomersCount}`,
      `Refund Count,${s.refundCount}`,
      `Refund Total,${s.refundTotal}`,
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'original_maal_analytics_summary.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return <div className="py-16 text-center text-xs text-[#132235]/60">Computing live database analytics...</div>;
  }

  const s = data.summary;
  const maxGatewayRev = Math.max(1, ...(data.salesByPaymentMethod || []).map((g: any) => g.revenue));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Analytics &amp; Financial Reports</h1>
          <p className="text-xs text-[#132235]/65 mt-0.5">
            Computed directly from live SQL order, payment, coupon, customer, and inventory tables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportAnalyticsCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#FFFFFF] border border-[#D6E6F2] hover:bg-[#D6E6F2]/40 text-[#132235] rounded-xl cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Summary
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Save PDF / Print Report
          </button>
        </div>
      </div>

      {/* Period Revenue Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          { label: '24h Sales', val: s.dailySales },
          { label: '7-Day Sales', val: s.weeklySales },
          { label: '30-Day Sales', val: s.monthlySales },
          { label: 'Yearly Sales', val: s.yearlySales },
          { label: 'Avg Order Value', val: s.avgOrderValue },
        ].map((card) => (
          <div key={card.label} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-3.5 sm:p-4 min-w-0">
            <p className="text-xs text-[#132235]/65">{card.label}</p>
            <p className="font-mono text-base sm:text-xl font-bold text-[#132235] mt-1 tabular-nums truncate">
              {formatMoney(card.val, settings.currencySymbol)}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales by Payment Method */}
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#132235]">Sales by Payment Gateway</h2>
          <div className="space-y-3">
            {(data.salesByPaymentMethod || []).map((g: any) => (
              <div key={g.gateway} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="uppercase font-mono font-semibold text-[#132235]">{g.gateway}</span>
                  <span className="font-mono tabular-nums text-[#132235]">
                    {formatMoney(g.revenue, settings.currencySymbol)} ({g.count})
                  </span>
                </div>
                <div className="h-2 bg-[#D6E6F2]/55 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#6EB8E1]"
                    style={{ width: `${Math.max(6, Math.round((g.revenue / maxGatewayRev) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Customer Retention & Refunds */}
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#132235]">Retention, Conversion &amp; Valuation</h2>
          <div className="divide-y divide-[#D6E6F2]/60">
            <div className="py-2.5 flex justify-between">
              <span className="text-[#132235]/70">Order Completion Rate</span>
              <span className="font-mono font-bold text-[#1B6B99]">{s.conversionRatePercent}%</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#132235]/70">New vs Returning Buyers</span>
              <span className="font-mono font-bold text-[#132235]">
                {s.newCustomersCount} new / {s.returningCustomersCount} repeat
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#132235]/70">Refunded Orders</span>
              <span className="font-mono font-bold text-rose-600">
                {s.refundCount} ({formatMoney(s.refundTotal, settings.currencySymbol)})
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#132235]/70">Inventory Retail Valuation</span>
              <span className="font-mono font-bold text-[#132235]">
                {formatMoney(Number(data.inventoryValuation?.retail_value || 0), settings.currencySymbol)} (
                {data.inventoryValuation?.total_units || 0} units)
              </span>
            </div>
          </div>
        </div>

        {/* Top Categories */}
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#132235]">Top Performing Categories</h2>
          <div className="divide-y divide-[#D6E6F2]/60">
            {(data.categoryStats || []).map((c: any) => (
              <div key={c.category_name} className="py-2.5 flex justify-between">
                <span className="font-medium text-[#132235]">
                  {c.category_name} ({c.units_sold} sold)
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#132235]">
                  {formatMoney(Number(c.revenue), settings.currencySymbol)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Popular Products & Coupon Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#132235]">Product Revenue Leaderboard</h2>
          <div className="divide-y divide-[#D6E6F2]/60">
            {(data.popularProducts || []).map((p: any) => (
              <div key={p.sku} className="py-2.5 flex justify-between gap-3">
                <span className="truncate font-medium text-[#132235]">
                  {p.title} <span className="font-mono text-[#132235]/50">({p.sku})</span>
                </span>
                <span className="font-mono tabular-nums shrink-0 text-[#132235]">
                  {p.sold_count} sold · <strong>{formatMoney(Number(p.revenue), settings.currencySymbol)}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#132235]">Coupon Code Performance</h2>
          <div className="divide-y divide-[#D6E6F2]/60">
            {(data.couponStats || []).map((c: any) => (
              <div key={c.code} className="py-2.5 flex justify-between">
                <span className="font-mono font-bold text-[#132235]">
                  {c.code} <span className="font-sans font-normal text-[#132235]/60">({c.discount_type})</span>
                </span>
                <span className="font-mono tabular-nums text-[#132235]">
                  {c.used_count} uses · -{formatMoney(Number(c.total_discounted), settings.currencySymbol)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. PAYMENT GATEWAYS, WHATSAPP CLOUD API & GENERAL STORE SETTINGS
// ============================================================================
export function AdminSettingsPage() {
  const { notify, refreshBootstrap } = useStore();
  const [data, setData] = useState<any>(null);
  const [confirmPurge, setConfirmPurge] = useState(false);

  // Store settings editable fields
  const [storeName, setStoreName] = useState('');
  const [tagline, setTagline] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [whatsappCloudEnabled, setWhatsappCloudEnabled] = useState(false);
  const [storeAddress, setStoreAddress] = useState('');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [taxRatePercent, setTaxRatePercent] = useState('8.25');
  const [announcementsText, setAnnouncementsText] = useState('');
  const [shippingMethods, setShippingMethods] = useState<any[]>([]);

  const loadSettings = useCallback(async () => {
    const res = await apiFetch('/api/admin/settings');
    setData(res);
    const s = res.storeSettings;
    setStoreName(s.storeName);
    setTagline(s.tagline);
    setBusinessEmail(s.businessEmail);
    setContactPhone(s.contactPhone);
    setWhatsappNumber(s.whatsappNumber);
    setWhatsappCloudEnabled(Boolean(s.whatsappCloudEnabled));
    setStoreAddress(s.storeAddress);
    setCurrencyCode(s.currencyCode);
    setCurrencySymbol(s.currencySymbol);
    setTaxRatePercent(String(s.taxRatePercent));
    setAnnouncementsText((s.announcementBarItems || []).join('\n'));
    setShippingMethods(res.shippingMethods || []);
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings/store', {
        method: 'PUT',
        body: JSON.stringify({
          storeName,
          tagline,
          businessEmail,
          contactPhone,
          whatsappNumber,
          whatsappCloudEnabled,
          storeAddress,
          currencyCode,
          currencySymbol,
          taxRatePercent: Number(taxRatePercent),
          announcementBarItems: announcementsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
          shippingMethods,
        }),
      });
      notify('Store settings, WhatsApp rules & shipping rates saved', 'success');
      await loadSettings();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Unable to save settings', 'error');
    }
  };

  const handleUpdateGateway = async (gw: any) => {
    try {
      await apiFetch(`/api/admin/settings/payment-gateways/${gw.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          displayName: gw.display_name,
          description: gw.description,
          isEnabled: gw.isEnabled,
          mode: gw.mode,
          merchantId: gw.merchant_id,
          publicKey: gw.public_key,
          instructions: gw.instructions,
        }),
      });
      notify(`${gw.display_name} gateway configuration saved`, 'success');
      await loadSettings();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Gateway update failed', 'error');
    }
  };

  const handlePurgeDemo = async () => {
    try {
      const res = await apiFetch('/api/admin/demo-data/purge', { method: 'POST' });
      notify(res.message || 'Demo data cleared', 'info');
      setConfirmPurge(false);
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Could not purge demo records', 'error');
    }
  };

  if (!data) {
    return <div className="py-16 text-center text-xs text-[#132235]/60">Loading store &amp; payment settings...</div>;
  }

  const patchGatewayLocal = (gatewayId: string, patch: Record<string, any>) => {
    setData((prev: any) => ({
      ...prev,
      paymentGateways: prev.paymentGateways.map((item: any) =>
        item.id === gatewayId ? { ...item, ...patch } : item
      ),
    }));
  };

  const primaryGateways = data.paymentGateways.filter(
    (gw: any) => gw.isEnabled || ['cod', 'bank_transfer'].includes(gw.gateway_code)
  );
  const deferredOnlineGateways = data.paymentGateways.filter(
    (gw: any) => !gw.isEnabled && !['cod', 'bank_transfer'].includes(gw.gateway_code)
  );

  const renderGatewayCard = (gw: any) => {
    const isOfflineDirect = ['cod', 'bank_transfer'].includes(gw.gateway_code);
    return (
      <div key={gw.id} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 space-y-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-base font-bold text-[#132235]">{gw.display_name}</p>
            <p className="text-[11px] text-[#132235]/60">{gw.description}</p>
          </div>

          <label className="inline-flex items-center gap-2 font-semibold text-[#132235] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={gw.isEnabled}
              onChange={(e) => patchGatewayLocal(gw.id, { isEnabled: e.target.checked })}
              className="accent-[#6EB8E1]"
            />
            Enabled
          </label>
        </div>

        {!isOfflineDirect && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={gw.mode}
              onChange={(e) => patchGatewayLocal(gw.id, { mode: e.target.value })}
              className="px-2.5 py-1.5 border border-[#D6E6F2] rounded-lg bg-[#FFFFFF] text-[#132235]"
            >
              <option value="test">Test / Sandbox</option>
              <option value="live">Live Production</option>
            </select>
            <input
              type="text"
              value={gw.merchant_id || ''}
              onChange={(e) => patchGatewayLocal(gw.id, { merchant_id: e.target.value })}
              placeholder="Merchant / Account ID"
              className="px-2.5 py-1.5 font-mono border border-[#D6E6F2] text-[#132235] rounded-lg"
            />
            <input
              type="text"
              value={gw.public_key || ''}
              onChange={(e) => patchGatewayLocal(gw.id, { public_key: e.target.value })}
              placeholder="Publishable / Client ID"
              className="px-2.5 py-1.5 font-mono border border-[#D6E6F2] text-[#132235] rounded-lg"
            />
          </div>
        )}

        <input
          type="text"
          value={gw.instructions || ''}
          onChange={(e) => patchGatewayLocal(gw.id, { instructions: e.target.value })}
          placeholder="Customer checkout instructions"
          className="w-full px-3 py-1.5 border border-[#D6E6F2] text-[#132235] rounded-lg"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => handleUpdateGateway(gw)}
            className="px-4 py-1.5 font-bold bg-[#D6E6F2] hover:bg-[#6EB8E1] text-[#132235] rounded-lg cursor-pointer transition-colors"
          >
            Save {gw.display_name}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
          Store Settings, Direct Payments &amp; WhatsApp Concierge
        </h1>
        <p className="text-xs text-[#132235]/65 mt-0.5">
          Manage Cash on Delivery, Bank Transfer, direct WhatsApp click-to-chat concierge, shipping rates, and store identity.
        </p>
      </div>

      {/* Active & Direct Payment Methods */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-[#132235]">Active Checkout Payment Methods</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {primaryGateways.map((gw: any) => renderGatewayCard(gw))}
        </div>

        {deferredOnlineGateways.length > 0 && (
          <details className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 text-xs">
            <summary className="font-display text-sm font-bold text-[#132235] cursor-pointer select-none">
              Online Card &amp; Wallet Gateways (Optional — Configure Stripe, PayPal, or Razorpay Later)
            </summary>
            <p className="text-[#132235]/65 mt-1.5 mb-4">
              Disabled by default so customers see Cash on Delivery and Direct Bank Transfer at checkout. Enable any gateway below whenever you are ready in the future.
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {deferredOnlineGateways.map((gw: any) => renderGatewayCard(gw))}
            </div>
          </details>
        )}
      </section>

      {/* General Store, Direct WhatsApp & Shipping Methods */}
      <form onSubmit={handleSaveStore} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-8 space-y-6">
        <h2 className="font-display text-lg font-bold text-[#132235]">
          Store Identity, Tax, Shipping &amp; Direct WhatsApp Number
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Store Name</label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3 py-2 border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-[#132235] mb-1">Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Business Email</label>
            <input
              type="email"
              value={businessEmail}
              onChange={(e) => setBusinessEmail(e.target.value)}
              className="w-full px-3 py-2 border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Public Phone</label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+92 315 5768121"
              className="w-full px-3 py-2 border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">WhatsApp Concierge Number (Digits)</label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="923155768121"
              className="w-full px-3 py-2 font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Currency Code</label>
            <input
              type="text"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="w-full px-3 py-2 font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Currency Symbol</label>
            <input
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="w-full px-3 py-2 font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#132235] mb-1">Sales Tax Rate (%)</label>
            <input
              type="number"
              step="0.01"
              value={taxRatePercent}
              onChange={(e) => setTaxRatePercent(e.target.value)}
              className="w-full px-3 py-2 font-mono border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
        </div>

        {/* Direct Click-to-Chat WhatsApp Concierge Note (No Cloud API Token Needed) */}
        <div className="p-4 rounded-xl bg-[#D6E6F2]/45 border border-[#6EB8E1]/40 flex items-start gap-3 text-xs">
          <MessageCircle className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#132235]">Direct WhatsApp Click-to-Chat Active</p>
            <p className="text-[#132235]/75 mt-0.5">
              Product inquiry buttons, order confirmation follow-ups, and the storefront WhatsApp button connect customers directly to{' '}
              <span className="font-mono font-semibold text-[#1B6B99]">
                wa.me/{(whatsappNumber || '923155768121').replace(/[^0-9]/g, '')}
              </span>{' '}
              with no API access tokens required.
            </p>
          </div>
        </div>

        {/* Shipping Methods */}
        <div className="space-y-2.5 text-xs">
          <p className="font-bold text-[#132235]">Shipping Methods &amp; Free-Delivery Thresholds</p>
          {shippingMethods.map((sm, idx) => (
            <div key={sm.id} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center bg-[#D6E6F2]/30 p-3 rounded-xl border border-[#D6E6F2]">
              <input
                type="text"
                value={sm.name}
                onChange={(e) =>
                  setShippingMethods((prev) => prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))
                }
                className="sm:col-span-2 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] rounded-lg"
              />
              <input
                type="number"
                step="0.01"
                value={sm.base_fee}
                onChange={(e) =>
                  setShippingMethods((prev) =>
                    prev.map((it, i) => (i === idx ? { ...it, base_fee: Number(e.target.value) } : it))
                  )
                }
                placeholder="Fee"
                className="px-2.5 py-1.5 font-mono bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] rounded-lg"
              />
              <input
                type="number"
                value={sm.free_shipping_threshold ?? ''}
                onChange={(e) =>
                  setShippingMethods((prev) =>
                    prev.map((it, i) =>
                      i === idx ? { ...it, free_shipping_threshold: e.target.value ? Number(e.target.value) : null } : it
                    )
                  )
                }
                placeholder="Free over $"
                className="px-2.5 py-1.5 font-mono bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] rounded-lg"
              />
              <label className="inline-flex items-center gap-1.5 font-medium text-[#132235]">
                <input
                  type="checkbox"
                  checked={Boolean(sm.is_active)}
                  onChange={(e) =>
                    setShippingMethods((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, is_active: e.target.checked ? 1 : 0 } : it))
                    )
                  }
                  className="accent-[#6EB8E1]"
                />
                Active
              </label>
            </div>
          ))}
        </div>

        {/* Scrolling Announcement Ticker Lines */}
        <div className="text-xs">
          <label className="block font-semibold text-[#132235] mb-1">
            Storefront Announcement Ticker Messages (one per line)
          </label>
          <textarea
            rows={3}
            value={announcementsText}
            onChange={(e) => setAnnouncementsText(e.target.value)}
            className="w-full p-3 border border-[#D6E6F2] text-[#132235] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#D6E6F2]">
          <div className="flex items-center gap-2">
            {!confirmPurge ? (
              <button
                type="button"
                onClick={() => setConfirmPurge(true)}
                className="px-3.5 py-2 text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl cursor-pointer"
              >
                Purge Initial Demo Seed Data
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-rose-700 font-semibold">Remove seeded demo products/orders/posts?</span>
                <button
                  type="button"
                  onClick={handlePurgeDemo}
                  className="px-3 py-1.5 bg-rose-600 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Confirm Purge
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPurge(false)}
                  className="px-2 py-1.5 text-[#132235]/65 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl cursor-pointer transition-colors"
          >
            Save Store Configuration
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// 5. RBAC PERMISSION MATRIX & SECURITY AUDIT LOGS
// ============================================================================
const MODULES = ['catalog', 'inventory', 'coupons', 'orders', 'customers', 'cms', 'support', 'analytics', 'settings', 'roles'];

export function AdminRolesPage() {
  const { notify } = useStore();
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');

  const loadRoles = useCallback(async () => {
    const res = await apiFetch('/api/admin/roles');
    const staffRoles = (res.roles || []).filter((r: any) => r.slug !== 'customer');
    setRoles(staffRoles);
    setPermissions(res.permissions || []);
    setStaffUsers(res.staffUsers || []);
    setAuditLogs(res.auditLogs || []);
    if (!selectedRoleId && staffRoles[1]) {
      setSelectedRoleId(staffRoles[1].id);
    }
  }, [selectedRoleId]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const activeRole = roles.find((r) => r.id === selectedRoleId) || roles[0];

  const getPermRow = (roleId: string, mod: string) => {
    const found = permissions.find((p) => p.role_id === roleId && p.module === mod);
    return {
      module: mod,
      canView: Boolean(found?.can_view),
      canCreate: Boolean(found?.can_create),
      canEdit: Boolean(found?.can_edit),
      canDelete: Boolean(found?.can_delete),
    };
  };

  const togglePerm = (mod: string, field: 'canView' | 'canCreate' | 'canEdit' | 'canDelete') => {
    if (!activeRole || activeRole.slug === 'super_admin') return;
    setPermissions((prev) => {
      const idx = prev.findIndex((p) => p.role_id === activeRole.id && p.module === mod);
      if (idx >= 0) {
        const colMap = { canView: 'can_view', canCreate: 'can_create', canEdit: 'can_edit', canDelete: 'can_delete' };
        const col = colMap[field];
        const copy = [...prev];
        copy[idx] = { ...copy[idx], [col]: copy[idx][col] ? 0 : 1 };
        return copy;
      }
      return [
        ...prev,
        {
          role_id: activeRole.id,
          module: mod,
          can_view: field === 'canView' ? 1 : 0,
          can_create: field === 'canCreate' ? 1 : 0,
          can_edit: field === 'canEdit' ? 1 : 0,
          can_delete: field === 'canDelete' ? 1 : 0,
        },
      ];
    });
  };

  const saveRoleMatrix = async () => {
    if (!activeRole || activeRole.slug === 'super_admin') return;
    try {
      const payload = MODULES.map((m) => getPermRow(activeRole.id, m));
      await apiFetch(`/api/admin/roles/${activeRole.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: payload }),
      });
      notify(`Updated RBAC permissions for ${activeRole.name}`, 'success');
      await loadRoles();
    } catch (err: any) {
      notify(err.message || 'Could not update role permissions', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
          Role-Based Access Control &amp; Security Audit Logs
        </h1>
        <p className="text-xs text-[#132235]/65 mt-0.5">
          Granular view/create/edit/delete permissions across 6 staff roles, enforced on both backend REST middleware and UI navigation.
        </p>
      </div>

      {/* Role Selector & Permission Matrix */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                  activeRole?.id === r.id ? 'bg-[#6EB8E1] text-[#132235] font-bold' : 'bg-[#D6E6F2]/45 text-[#132235] hover:bg-[#D6E6F2]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>

          {activeRole && activeRole.slug !== 'super_admin' && (
            <button
              type="button"
              onClick={saveRoleMatrix}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#C8ABE6] hover:bg-[#6EB8E1] text-[#132235] rounded-xl cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Save {activeRole.name} Permissions
            </button>
          )}
        </div>

        {activeRole && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#D6E6F2] text-[#132235]/70 text-left">
                  <th className="py-2.5">Platform Module</th>
                  <th className="py-2.5 text-center">View</th>
                  <th className="py-2.5 text-center">Create</th>
                  <th className="py-2.5 text-center">Edit</th>
                  <th className="py-2.5 text-center">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E6F2]/60">
                {MODULES.map((mod) => {
                  const row = getPermRow(activeRole.id, mod);
                  const locked = activeRole.slug === 'super_admin';
                  return (
                    <tr key={mod}>
                      <td className="py-2.5 capitalize font-semibold text-[#132235]">{mod}</td>
                      {(['canView', 'canCreate', 'canEdit', 'canDelete'] as const).map((field) => (
                        <td key={field} className="py-2.5 text-center">
                          <input
                            type="checkbox"
                            disabled={locked}
                            checked={locked ? true : row[field]}
                            onChange={() => togglePerm(mod, field)}
                            className="accent-[#6EB8E1]"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Staff Accounts & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1B6B99]" />
            <h2 className="font-display text-base font-bold text-[#132235]">Active Staff Directory</h2>
          </div>
          <div className="divide-y divide-[#D6E6F2]/60">
            {staffUsers.map((u) => (
              <div key={u.id} className="py-2.5">
                <p className="font-semibold text-[#132235]">{u.full_name || u.email}</p>
                <p className="text-[#132235]/65 break-all">
                  {u.role_name} · <span className="font-mono">{u.email}</span>
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#132235]">Immutable Admin Audit Logs</h2>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#D6E6F2]/60">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-start justify-between gap-1 sm:gap-4">
                <div>
                  <span className="font-mono font-bold text-[#1B6B99]">{log.action}</span>
                  <span className="text-[#132235]/65"> by {log.actor_email || 'System'}</span>
                  {log.entity_id && <span className="font-mono text-[#132235]/45"> · #{log.entity_id.slice(0, 8)}</span>}
                </div>
                <span className="font-mono text-[11px] text-[#132235]/50 tabular-nums shrink-0">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
