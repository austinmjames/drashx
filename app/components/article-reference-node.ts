import { Node } from "@tiptap/core";
import { parseArticleReference } from "@/lib/article-reference";

/** A link to another article in the project, kept as one piece while writing. */
export const ArticleReferenceNode = Node.create({
  name: "articleReference",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({ articleId: { default: null }, label: { default: "" } }),
  renderText({ node }) { return parseArticleReference(node.attrs)?.label ?? "Article reference"; },
  renderHTML({ node }) {
    return ["span", { class: "mx-0.5 rounded bg-md-secondary-container px-1 text-md-on-secondary-container" },
      parseArticleReference(node.attrs)?.label ?? "Article reference"];
  },
});
