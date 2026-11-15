import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calendar, Eye, Paperclip, Search, Share2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { BlogPost, CmsPage } from '../types';
import { SEOHead, SmartImage } from '../components/SEOHead';

// ============================================================================
// 1. Public Blog / Journal Index (/blog)
// ============================================================================
export function BlogListPage() {
  const { settings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [loading, setLoading] = useState(true);

  const selectedCat = searchParams.get('category') || '';
  const search = searchParams.get('search') || '';

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (selectedCat) qs.set('category', selectedCat);
    if (search) qs.set('search', search);

    apiFetch(`/api/store/posts?${qs.toString()}`)
      .then((res) => {
        setPosts(res.posts || []);
        setCategories(res.categories || []);
      })
      .finally(() => setLoading(false));
  }, [selectedCat, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      <SEOHead
        title={`Editorial Journal — ${settings.storeName}`}
        description="Essays on industrial design, lossless acoustics, architectural lighting, and intentional travel."
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 pb-6 sm:pb-8 border-b border-[#D6E6F2]">
        <div>
          <p className="text-xs font-semibold text-[#1B6B99] mb-1">Original Maal Editorial</p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#132235]">The Original Maal Journal</h1>
          <p className="text-sm text-[#132235]/75 mt-1.5 max-w-xl">
            Long-form essays on material craft, workspace acoustics, and living with fewer, better objects.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#1B6B99] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              const next = new URLSearchParams(searchParams);
              if (e.target.value) next.set('search', e.target.value);
              else next.delete('search');
              setSearchParams(next);
            }}
            placeholder="Search journal essays..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSearchParams({})}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            !selectedCat ? 'bg-[#6EB8E1] text-[#132235]' : 'bg-[#D6E6F2]/55 text-[#132235] hover:bg-[#C8ABE6]/55'
          }`}
        >
          All Topics
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSearchParams({ category: c.slug })}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              selectedCat === c.slug ? 'bg-[#6EB8E1] text-[#132235]' : 'bg-[#D6E6F2]/55 text-[#132235] hover:bg-[#C8ABE6]/55'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-[#D6E6F2]/40 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="p-12 text-center border border-[#D6E6F2] rounded-2xl text-sm text-[#132235]/65">
          No published articles match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {posts.map((post) => (
            <article
              key={post.id}
              className="group bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden flex flex-col hover:border-[#6EB8E1] hover:shadow-lg transition-all"
            >
              <Link to={`/blog/${post.slug}`} className="aspect-[16/10] bg-[#D6E6F2]/35 overflow-hidden block">
                <SmartImage
                  src={post.featured_image_url}
                  alt={post.featured_image_alt || post.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </Link>
              <div className="p-5 sm:p-6 flex flex-col flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#132235]/65 mb-2">
                  <span className="font-semibold text-[#1B6B99]">{post.category_name || 'Editorial'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.author_name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{post.view_count} views</span>
                </div>
                <Link
                  to={`/blog/${post.slug}`}
                  className="font-display text-xl font-bold text-[#132235] group-hover:text-[#1B6B99] transition-colors mb-2"
                >
                  {post.title}
                </Link>
                <p className="text-sm text-[#132235]/75 line-clamp-3 flex-1">{post.excerpt}</p>
                <Link
                  to={`/blog/${post.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B99] hover:text-[#132235] mt-4"
                >
                  Read Full Article <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. Single Blog Post Reader (/blog/:slug) with Article Schema.org JSON-LD
// ============================================================================
export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, notify } = useStore();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch(`/api/store/posts/${slug}`)
      .then((res) => {
        setPost(res.post);
        setRelated(res.relatedPosts || []);
      })
      .catch(() => setPost(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="max-w-3xl mx-auto py-20 text-center text-sm text-slate-500">Loading article...</div>;
  }
  if (!post) {
    return <div className="max-w-3xl mx-auto py-20 text-center text-sm text-slate-600">Article not found.</div>;
  }

  const canonical = post.canonical_url || `${window.location.origin}/blog/${post.slug}`;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      <SEOHead
        title={post.seo_title || `${post.title} — ${settings.storeName}`}
        description={post.meta_description || post.excerpt}
        canonicalUrl={canonical}
        ogImage={post.og_image_url || post.featured_image_url}
        ogType="article"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.meta_description || post.excerpt,
          author: { '@type': 'Person', name: post.author_name },
          datePublished: post.published_at || post.created_at,
          publisher: { '@type': 'Organization', name: settings.storeName },
        }}
      />

      <nav className="text-xs text-[#132235]/65 flex flex-wrap items-center gap-1.5 min-w-0">
        <Link to="/" className="hover:text-[#132235]">
          Home
        </Link>
        <span>/</span>
        <Link to="/blog" className="hover:text-[#132235]">
          Journal
        </Link>
        <span>/</span>
        <span className="text-[#132235] font-medium truncate">{post.title}</span>
      </nav>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#132235]/65">
          <span className="font-semibold text-[#1B6B99]">{post.category_name || 'Editorial'}</span>
          <span aria-hidden="true">·</span>
          <span>By {post.author_name}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Calendar className="w-3.5 h-3.5" />
            {new Date(post.published_at || post.created_at).toLocaleDateString()}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Eye className="w-3.5 h-3.5" />
            {post.view_count}
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#132235] leading-tight">{post.title}</h1>
        {post.excerpt && <p className="text-sm sm:text-base text-[#132235]/80 leading-relaxed">{post.excerpt}</p>}
      </header>

      {post.featured_image_url && (
        <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#D6E6F2]/35 border border-[#D6E6F2]">
          <SmartImage
            src={post.featured_image_url}
            alt={post.featured_image_alt || post.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div
        className="maal-prose max-w-3xl mx-auto pt-2"
        dangerouslySetInnerHTML={{ __html: post.content_html }}
      />

      <footer className="max-w-3xl mx-auto pt-6 border-t border-[#D6E6F2] flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-[#132235]/65">
          {post.tags.length > 0 && <span>Topics: {post.tags.join(' · ')}</span>}
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(canonical);
            notify('Article URL copied to clipboard', 'info');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132235] hover:text-[#1B6B99] cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          Share Essay
        </button>
      </footer>

      {related.length > 0 && (
        <section className="pt-10 border-t border-[#D6E6F2] space-y-5">
          <h2 className="font-display text-xl font-bold text-[#132235]">More from the Journal</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {related.map((r) => (
              <Link
                key={r.id}
                to={`/blog/${r.slug}`}
                className="p-4 rounded-xl border border-[#D6E6F2] bg-[#FFFFFF] hover:border-[#6EB8E1] hover:bg-[#D6E6F2]/25 transition-colors space-y-1.5"
              >
                <p className="font-display text-sm font-bold text-[#132235] line-clamp-2">{r.title}</p>
                <p className="text-xs text-[#132235]/70 line-clamp-2">{r.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

// ============================================================================
// 3. Dynamic CMS Website Page Viewer (/page/:slug — About, Contact, Policies, FAQ)
// ============================================================================
export function CmsPageView() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, user, notify } = useStore();
  const [page, setPage] = useState<CmsPage | null>(null);
  const [loading, setLoading] = useState(true);

  // Interactive Support Ticket Form when viewing Contact Us page
  const [name, setName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('product_question');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiFetch(`/api/store/pages/${slug}`)
      .then((res) => setPage(res.page))
      .catch(() => setPage(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('customerName', name);
      fd.append('customerEmail', email);
      fd.append('category', category);
      fd.append('orderNumber', orderNumber);
      fd.append('subject', subject);
      fd.append('message', message);
      if (file) fd.append('attachment', file);

      const res = await apiFetch('/api/store/tickets', { method: 'POST', body: fd });
      notify(`Support Ticket ${res.ticketNumber} created!`, 'success', 'Our concierge team will reply shortly.');
      setSubject('');
      setMessage('');
      setOrderNumber('');
      setFile(null);
    } catch (err: any) {
      notify(err.message || 'Unable to submit inquiry', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <div className="max-w-3xl mx-auto py-20 text-center text-sm text-slate-500">Loading page...</div>;
  }
  if (!page) {
    return <div className="max-w-3xl mx-auto py-20 text-center text-sm text-slate-600">Page not found.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      <SEOHead
        title={page.seo_title || `${page.title} — ${settings.storeName}`}
        description={page.meta_description || settings.tagline}
        canonicalUrl={page.canonical_url || `${window.location.origin}/page/${page.slug}`}
      />

      <div className="space-y-3 border-b border-[#D6E6F2] pb-5 sm:pb-6">
        <nav className="text-xs text-[#132235]/65 flex flex-wrap items-center gap-1.5">
          <Link to="/" className="hover:text-[#132235]">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#132235] font-medium">{page.title}</span>
        </nav>
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#132235]">{page.title}</h1>
      </div>

      {page.featured_image_url && (
        <div className="aspect-[16/8] rounded-2xl overflow-hidden bg-[#D6E6F2]/35 border border-[#D6E6F2]">
          <SmartImage src={page.featured_image_url} alt={page.title} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="maal-prose" dangerouslySetInnerHTML={{ __html: page.content_html }} />

      {page.template === 'contact' && (
        <form
          onSubmit={handleContactSubmit}
          className="bg-[#D6E6F2]/40 border border-[#6EB8E1]/35 rounded-2xl p-4 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#132235]">Submit a Direct Support Ticket</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name *"
              className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            >
              <option value="product_question">Product Question</option>
              <option value="order_issue">Order Issue</option>
              <option value="shipping">Shipping &amp; Delivery</option>
              <option value="returns">Returns &amp; Warranty</option>
              <option value="billing">Billing</option>
            </select>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Order Number (Optional, e.g., OM-2026...)"
              className="px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Inquiry Subject *"
            className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can our concierge team help?"
            className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <label className="inline-flex items-center gap-2 max-w-full min-w-0 text-xs font-semibold text-[#132235] bg-[#FFFFFF] border border-[#D6E6F2] hover:border-[#6EB8E1] px-3.5 py-2 rounded-xl cursor-pointer transition-colors">
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{file ? file.name : 'Attach Screenshot or File'}</span>
              <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
            </label>
            <button
              type="submit"
              disabled={sending}
              className="px-6 py-2.5 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
            >
              {sending ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
