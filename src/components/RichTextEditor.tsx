import React, { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import Placeholder from '@tiptap/extension-placeholder';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Eye,
  FileCode,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Video,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

interface InternalLinkTarget {
  type: string;
  title: string;
  url: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write rich editorial content, insert tables, media captions, videos, or internal product links...',
}: RichTextEditorProps) {
  const [editorMode, setEditorMode] = useState<'visual' | 'html' | 'preview'>('visual');
  const [rawHtml, setRawHtml] = useState(value);

  // Dialog states
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTargetBlank, setLinkTargetBlank] = useState(false);
  const [linkNoFollow, setLinkNoFollow] = useState(false);
  const [linkSponsored, setLinkSponsored] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const [internalTargets, setInternalTargets] = useState<InternalLinkTarget[]>([]);

  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [mediaLibrary, setMediaLibrary] = useState<Array<{ id: string; file_url: string; file_name: string; alt_text: string }>>([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [showVideoModal, setShowVideoModal] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: {
          openOnClick: false,
          HTMLAttributes: {
            class: 'text-indigo-600 underline',
          },
        },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Image.configure({
        inline: false,
        allowBase64: true,
      }),
      Youtube.configure({
        controls: true,
        nocookie: true,
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      setRawHtml(html);
      onChange(html);
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false });
      setRawHtml(value || '');
    }
  }, [value, editor]);

  const openLinkDialog = async () => {
    if (editor) {
      const prevAttrs = editor.getAttributes('link');
      setLinkUrl(prevAttrs.href || '');
      setLinkTargetBlank(prevAttrs.target === '_blank');
      const rel = String(prevAttrs.rel || '');
      setLinkNoFollow(rel.includes('nofollow'));
      setLinkSponsored(rel.includes('sponsored'));
    }
    setShowLinkModal(true);
    try {
      const data = await apiFetch('/api/admin/cms/link-targets');
      setInternalTargets(data.targets || []);
    } catch {
      setInternalTargets([]);
    }
  };

  const applyLink = () => {
    if (!editor) return;
    if (!linkUrl.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setShowLinkModal(false);
      return;
    }

    const relParts: string[] = [];
    if (linkTargetBlank) relParts.push('noopener', 'noreferrer');
    if (linkNoFollow) relParts.push('nofollow');
    if (linkSponsored) relParts.push('sponsored');

    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({
        href: linkUrl.trim(),
        target: linkTargetBlank ? '_blank' : '_self',
        rel: relParts.length > 0 ? relParts.join(' ') : null,
      })
      .run();

    setShowLinkModal(false);
  };

  const openImageDialog = async () => {
    setImageUrl('');
    setImageAlt('');
    setImageCaption('');
    setShowImageModal(true);
    try {
      const data = await apiFetch('/api/admin/media');
      setMediaLibrary(data.media || []);
    } catch {
      setMediaLibrary([]);
    }
  };

  const handleUploadMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('altText', imageAlt || file.name);
      fd.append('caption', imageCaption);
      const res = await apiFetch('/api/admin/media/upload', { method: 'POST', body: fd });
      if (res.media?.file_url) {
        setImageUrl(res.media.file_url);
        setMediaLibrary((prev) => [res.media, ...prev]);
      }
    } catch (err) {
      console.error('Upload image error:', err);
    } finally {
      setUploadingImage(false);
    }
  };

  const insertSelectedImage = () => {
    if (!editor || !imageUrl.trim()) return;
    if (imageCaption.trim()) {
      editor
        .chain()
        .focus()
        .insertContent(
          `<figure><img src="${imageUrl.trim()}" alt="${imageAlt.trim()}" /><figcaption>${imageCaption.trim()}</figcaption></figure><p></p>`
        )
        .run();
    } else {
      editor.chain().focus().setImage({ src: imageUrl.trim(), alt: imageAlt.trim() }).run();
    }
    setShowImageModal(false);
  };

  const insertVideoEmbed = () => {
    if (!editor || !videoUrl.trim()) return;
    if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
      editor.commands.setYoutubeVideo({ src: videoUrl.trim(), width: 720, height: 405 });
    } else {
      editor
        .chain()
        .focus()
        .insertContent(`<p><a href="${videoUrl.trim()}" target="_blank" rel="noopener noreferrer">${videoUrl.trim()}</a></p>`)
        .run();
    }
    setVideoUrl('');
    setShowVideoModal(false);
  };

  const switchMode = (nextMode: 'visual' | 'html' | 'preview') => {
    if (editorMode === 'html' && nextMode !== 'html' && editor) {
      editor.commands.setContent(rawHtml, { emitUpdate: false });
      onChange(rawHtml);
    }
    setEditorMode(nextMode);
  };

  if (!editor) return null;

  const Btn = ({
    active,
    onClick,
    title,
    children,
  }: {
    active?: boolean;
    onClick: () => void;
    title: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
        active ? 'bg-[#6EB8E1] text-[#132235] font-semibold' : 'text-[#132235] hover:bg-[#D6E6F2]/75'
      }`}
    >
      {children}
    </button>
  );

  const filteredTargets = internalTargets.filter(
    (t) =>
      t.title.toLowerCase().includes(linkSearch.toLowerCase()) ||
      t.url.toLowerCase().includes(linkSearch.toLowerCase())
  );

  return (
    <div className="border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] overflow-hidden">
      {/* Formatting & Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#D6E6F2]/45 border-b border-[#D6E6F2]">
        <div className="flex flex-wrap items-center gap-0.5">
          <Btn
            active={editor.isActive('heading', { level: 1 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            title="Heading 1"
          >
            <Heading1 className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('heading', { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            title="Heading 2"
          >
            <Heading2 className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('heading', { level: 3 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            title="Heading 3"
          >
            <Heading3 className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('heading', { level: 4 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}
            title="Heading 4"
          >
            <Heading4 className="w-4 h-4" />
          </Btn>

          <span className="w-px h-5 bg-slate-300 mx-1" />

          <Btn
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
          >
            <Bold className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            <Italic className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline"
          >
            <UnderlineIcon className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('strike')}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            title="Strikethrough"
          >
            <Strikethrough className="w-4 h-4" />
          </Btn>

          <span className="w-px h-5 bg-slate-300 mx-1" />

          <Btn
            active={editor.isActive({ textAlign: 'left' })}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            title="Align Left"
          >
            <AlignLeft className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive({ textAlign: 'center' })}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            title="Align Center"
          >
            <AlignCenter className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive({ textAlign: 'right' })}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            title="Align Right"
          >
            <AlignRight className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive({ textAlign: 'justify' })}
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            title="Justify"
          >
            <AlignJustify className="w-4 h-4" />
          </Btn>

          <span className="w-px h-5 bg-slate-300 mx-1" />

          <Btn
            active={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bulleted List"
          >
            <List className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered List"
          >
            <ListOrdered className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            title="Blockquote"
          >
            <Quote className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('codeBlock')}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            title="Code Block"
          >
            <Code className="w-4 h-4" />
          </Btn>

          <span className="w-px h-5 bg-slate-300 mx-1" />

          <Btn active={editor.isActive('link')} onClick={openLinkDialog} title="Insert Internal or External Link">
            <LinkIcon className="w-4 h-4" />
          </Btn>
          <Btn onClick={openImageDialog} title="Insert Image & Caption">
            <ImageIcon className="w-4 h-4" />
          </Btn>
          <Btn onClick={() => setShowVideoModal(true)} title="Embed YouTube / Video">
            <Video className="w-4 h-4" />
          </Btn>
          <Btn
            active={editor.isActive('table')}
            onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
            title="Insert 3x3 Table"
          >
            <TableIcon className="w-4 h-4" />
          </Btn>

          {editor.isActive('table') && (
            <div className="flex items-center gap-1 ml-1 bg-[#C8ABE6]/35 px-2 py-0.5 rounded-lg border border-[#C8ABE6]">
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowAfter().run()}
                className="text-[11px] font-semibold text-[#132235] hover:underline px-1 cursor-pointer"
              >
                +Row
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnAfter().run()}
                className="text-[11px] font-semibold text-[#132235] hover:underline px-1 cursor-pointer"
              >
                +Col
              </button>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteTable().run()}
                className="text-[11px] font-medium text-rose-600 hover:underline px-1 inline-flex items-center cursor-pointer"
                title="Delete Table"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}

          <span className="w-px h-5 bg-slate-300 mx-1" />

          <Btn onClick={() => editor.chain().focus().undo().run()} title="Undo">
            <Undo2 className="w-4 h-4" />
          </Btn>
          <Btn onClick={() => editor.chain().focus().redo().run()} title="Redo">
            <Redo2 className="w-4 h-4" />
          </Btn>
        </div>

        {/* Mode Switcher: Visual / HTML Source / Storefront Preview */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => switchMode('visual')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              editorMode === 'visual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Visual
          </button>
          <button
            type="button"
            onClick={() => switchMode('html')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              editorMode === 'html' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            HTML
          </button>
          <button
            type="button"
            onClick={() => switchMode('preview')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              editorMode === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
        </div>
      </div>

      {/* Editor Body */}
      {editorMode === 'visual' && (
        <div className="p-3.5 sm:p-5 min-h-[320px] max-h-[600px] overflow-y-auto verve-prose">
          <EditorContent editor={editor} />
        </div>
      )}

      {editorMode === 'html' && (
        <div className="p-3 bg-slate-950">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2 font-mono">
            <Code2 className="w-3.5 h-3.5" />
            <span>Direct HTML Source Editor — changes sync automatically when returning to Visual or saving</span>
          </div>
          <textarea
            value={rawHtml}
            onChange={(e) => {
              setRawHtml(e.target.value);
              onChange(e.target.value);
            }}
            rows={14}
            className="w-full bg-slate-900 text-emerald-300 font-mono text-xs p-4 rounded-lg border border-slate-800 focus:outline-none focus:border-indigo-500"
          />
        </div>
      )}

      {editorMode === 'preview' && (
        <div className="p-6 bg-slate-50/50 min-h-[320px]">
          <p className="text-xs font-medium text-slate-400 mb-4 pb-2 border-b border-slate-200">
            Storefront Article Preview
          </p>
          <div
            className="verve-prose max-w-3xl mx-auto"
            dangerouslySetInnerHTML={{ __html: rawHtml || '<p class="text-slate-400">Nothing to preview yet.</p>' }}
          />
        </div>
      )}

      {/* Internal & External Hyperlink Modal */}
      {showLinkModal && (
        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900">Insert Hyperlink (External or Internal Store Content)</h4>
            <button
              type="button"
              onClick={() => setShowLinkModal(false)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">Destination URL</label>
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com or /product/..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={linkTargetBlank}
                    onChange={(e) => setLinkTargetBlank(e.target.checked)}
                  />
                  Open in new tab
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={linkNoFollow}
                    onChange={(e) => setLinkNoFollow(e.target.checked)}
                  />
                  rel=&quot;nofollow&quot;
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={linkSponsored}
                    onChange={(e) => setLinkSponsored(e.target.checked)}
                  />
                  rel=&quot;sponsored&quot;
                </label>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={applyLink}
                  className="px-3.5 py-1.5 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-lg hover:bg-[#C8ABE6] cursor-pointer"
                >
                  Apply Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().unsetLink().run();
                    setShowLinkModal(false);
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] rounded-lg cursor-pointer"
                >
                  Remove Link
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Quick-Pick Existing Product, Post, or Page
              </label>
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Filter internal pages, products, posts..."
                className="w-full px-3 py-1.5 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg"
              />
              <div className="max-h-32 overflow-y-auto border border-[#D6E6F2] rounded-lg bg-[#FFFFFF] divide-y divide-[#D6E6F2]/50">
                {filteredTargets.map((t) => (
                  <button
                    key={t.url}
                    type="button"
                    onClick={() => setLinkUrl(t.url)}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-[#D6E6F2]/50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate font-medium text-[#132235]">{t.title}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{t.type}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image + Caption + Media Library Picker Modal */}
      {showImageModal && (
        <div className="p-4 bg-[#D6E6F2]/35 border-t border-[#D6E6F2] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[#132235]">Insert Image &amp; Optional Caption</h4>
            <button
              type="button"
              onClick={() => setShowImageModal(false)}
              className="text-xs text-slate-500 hover:text-[#132235] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Image URL or select/upload below"
              className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg"
            />
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="SEO Image Alt Text"
              className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg"
            />
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="Optional Figure Caption"
              className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg cursor-pointer hover:bg-[#D6E6F2]/40">
              <Plus className="w-3.5 h-3.5" />
              {uploadingImage ? 'Uploading...' : 'Upload New Image'}
              <input type="file" accept="image/*" onChange={handleUploadMediaFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={insertSelectedImage}
              className="px-4 py-1.5 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-lg hover:bg-[#C8ABE6] cursor-pointer"
            >
              Insert Into Content
            </button>
          </div>
          {mediaLibrary.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              {mediaLibrary.slice(0, 10).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setImageUrl(m.file_url);
                    setImageAlt(m.alt_text || m.file_name);
                  }}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    imageUrl === m.file_url ? 'border-[#6EB8E1]' : 'border-[#D6E6F2]'
                  }`}
                >
                  <img src={m.file_url} alt={m.alt_text} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Video Embed Modal */}
      {showVideoModal && (
        <div className="p-4 bg-[#D6E6F2]/35 border-t border-[#D6E6F2] flex flex-wrap items-center gap-3">
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="Paste YouTube video URL (e.g., https://www.youtube.com/watch?v=...)"
            className="w-full sm:flex-1 min-w-0 px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg"
          />
          <button
            type="button"
            onClick={insertVideoEmbed}
            className="px-4 py-2 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-lg hover:bg-[#C8ABE6] cursor-pointer"
          >
            Embed Video
          </button>
          <button
            type="button"
            onClick={() => setShowVideoModal(false)}
            className="px-3 py-2 text-xs text-slate-600 hover:text-[#132235] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
