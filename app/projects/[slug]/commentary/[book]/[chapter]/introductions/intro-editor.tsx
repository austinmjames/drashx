"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import OrderedList from "@tiptap/extension-ordered-list";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, List, ListOrdered, Save, Underline, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition, type FormEvent } from "react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { HelpPopover } from "@/app/components/help-popover";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import { WritingWordCount } from "@/app/components/writing-word-count";
import { commentaryWordCount } from "@/lib/writing-word-count";
import type { IntroNode } from "@/lib/chapter-intro-document";
import { numberedArticleEditorDocument } from "@/lib/manuscript-footnotes";
import { FootnoteReference } from "@/app/components/manuscript-footnote-node";
import { ManuscriptFootnoteControls } from "@/app/components/manuscript-footnote-controls";
import { referenceIconButton, ReferenceToolContents } from "../reference-toolbar-icons";

const StyledNumbers = OrderedList.extend({
  addAttributes() {
    return { ...this.parent?.(), listStyle: { default: "decimal",
      parseHTML: e => e.style.listStyleType || "decimal",
      renderHTML: ({ listStyle }) => ({ style: `list-style-type:${listStyle}` }),
    } };
  },
});
const extensions = [StarterKit.configure({heading:{ levels:[2,3] }, orderedList:false, blockquote:false, code:false, codeBlock:false, link:false, strike:false, horizontalRule:false}), StyledNumbers, FootnoteReference];
type Result = { error?: string; href?: string };

export function IntroEditor({ title, hideTitle = false, document, save, onCancel, onSaved }: { title: string; hideTitle?: boolean; document?: IntroNode; save: (d:FormData)=>Promise<Result>; onCancel?:()=>void; onSaved?:()=>void }) {
  const router = useRouter();
  const label = useId();
  const [pending, transition] = useTransition();
  const [error, setError] = useState("");
  const [draftTitle,setDraftTitle]=useState(title);
  const [draftHideTitle,setDraftHideTitle]=useState(hideTitle);
  const [baselineProse,setBaselineProse]=useState<ProseMirrorNode|null>(null);
  const [initialDocument] = useState(() => document ? numberedArticleEditorDocument(document) : undefined);
  const editor = useEditor({extensions, immediatelyRender:false, content:initialDocument,
    onCreate:({editor:created})=>setBaselineProse(created.state.doc),
    editorProps:{attributes:{role:"textbox","aria-labelledby":label,"aria-multiline":"true",spellcheck:"true",dir:"auto",
      class:"mx-auto min-h-[50dvh] max-w-[76ch] bg-canvas px-3 py-4 leading-relaxed sm:px-4 sm:py-5 [overflow-wrap:anywhere] focus:outline-none [&_h2]:my-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ol]:ps-7 [&_ul]:ps-7 [&_p+p]:mt-3"}},
  });
  const prose = useEditorState({ editor, selector: ({ editor }) => editor?.state.doc });
  // Compare normalized editor nodes, so initial document hydration and selection changes
  // do not mark the article dirty. Formatting and footnotes are part of the document.
  const dirty=draftTitle!==title||draftHideTitle!==hideTitle||Boolean(editor&&(!baselineProse||!(prose??editor.state.doc).eq(baselineProse)));
  const wordCount = useMemo(() => editor
    ? commentaryWordCount((prose ?? editor.state.doc).toJSON()) : 0, [editor, prose]);
  const formats = useEditorState({editor, selector: ({editor:e}) => ({
    bold:e?.isActive("bold")??false, italic:e?.isActive("italic")??false, underline:e?.isActive("underline")??false,
    h2:e?.isActive("heading",{level:2})??false, h3:e?.isActive("heading",{level:3})??false,
    bullet:e?.isActive("bulletList")??false, list:e?.isActive("orderedList")??false,
  })});
  const tools = [
    {name:"Heading",Icon:Heading2,on:formats?.h2,go:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
    {name:"Subheading",Icon:Heading3,on:formats?.h3,go:()=>editor?.chain().focus().toggleHeading({level:3}).run()},
    {name:"Bold",Icon:Bold,on:formats?.bold,go:()=>editor?.chain().focus().toggleBold().run()},
    {name:"Italic",Icon:Italic,on:formats?.italic,go:()=>editor?.chain().focus().toggleItalic().run()},
    {name:"Underline",Icon:Underline,on:formats?.underline,go:()=>editor?.chain().focus().toggleUnderline().run()},
    {name:"Bulleted list",Icon:List,on:formats?.bullet,go:()=>editor?.chain().focus().toggleBulletList().run()},
    {name:"Ordered list",Icon:ListOrdered,on:formats?.list,go:()=>editor?.chain().focus().toggleOrderedList().run()},
  ];
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!editor) return;
    const data = new FormData(e.currentTarget);
    if (!String(data.get("title") ?? "").trim()) {
      setError("Enter an article title.");
      e.currentTarget.querySelector<HTMLInputElement>('input[name="title"]')?.focus();
      return;
    }
    data.set("document",JSON.stringify(editor.getJSON())); setError("");
    transition(async()=>{
      try {
        const result = await save(data);
        if (result.href) { showActionToast("Article saved."); router.push(result.href); router.refresh(); if(onSaved)onSaved();else onCancel?.(); }
        else setError(result.error ?? "The article could not be saved.");
      } catch { setError("The article could not be saved."); }
    });
  }
  return <ManuscriptFootnoteControls editor={editor} disabled={pending} buttonClass={referenceIconButton}
    icon={<ReferenceToolContents kind="footnote" label="Add footnote" />}
    render={({button,list})=><form data-dx-authoring-editor data-dx-authoring-dirty={dirty} aria-busy={pending} onSubmit={submit} className="grid min-w-0 gap-4">
    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <label className="grid min-w-0 gap-1 text-sm font-medium">Title
        <input name="title" dir="auto" required pattern={".*\\S.*"} spellCheck maxLength={200}
          className={accountControlClass} value={draftTitle} onChange={event=>setDraftTitle(event.target.value)}/>
      </label>
      <div className="flex items-center gap-2">
        <label className="inline-flex min-h-11 w-fit items-center gap-2 text-sm">
          <input type="checkbox" name="hideTitle" checked={draftHideTitle} onChange={event=>setDraftHideTitle(event.target.checked)} className="size-5 accent-md-primary" />
          Hide title in PDF
        </label>
        <HelpPopover label="About hiding the article title">
          Leave the heading out of the PDF. The title stays visible in the project.
        </HelpPopover>
      </div>
    </div>
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
      <div id={label} className="text-sm font-medium">Article text</div>
      {editor && <WritingWordCount count={wordCount} />}
    </div>
    <div className="rounded-2xl border border-border-control focus-within:ring-2 focus-within:ring-focus-ring">
      <div role="group" aria-label="Formatting controls" className="sticky top-[var(--site-header-height,5rem)] z-10 flex flex-wrap items-center gap-1 rounded-t-2xl bg-md-surface-container p-1">
        {tools.map(({name,Icon,on,go})=><button key={name} type="button" disabled={!editor || pending} title={name} aria-label={name} aria-pressed={Boolean(on)}
          className="inline-flex size-11 items-center justify-center rounded-full aria-pressed:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring"
          onMouseDown={e=>e.preventDefault()} onClick={go}><Icon aria-hidden="true" className="size-5"/></button>)}
        {button}
      </div>
      <EditorContent editor={editor}/>
    </div>
    {list}
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <div className="flex flex-wrap gap-2 rounded-xl border border-border-subtle bg-canvas p-2 md:sticky md:bottom-0 md:z-10">
      <button type="submit" className={accountButtonClass} disabled={pending || !editor}>
        <Save aria-hidden="true" className="size-4"/>{pending ? "Saving…" : "Save article"}
      </button>
      {onCancel && <button type="button" onClick={onCancel} className={accountSecondaryButtonClass}>
        <X aria-hidden="true" className="size-4"/> Cancel
      </button>}
    </div>
  </form>} />;
}
