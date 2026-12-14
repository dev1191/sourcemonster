import sanitizeHtml from "sanitize-html";

/**
 * Allow-list for admin-authored rich text that is rendered with `set:html`.
 *
 * Content is written through the contentEditable editor (and pastes straight
 * from Word / web pages), so it must be treated as untrusted markup.
 */
const options: sanitizeHtml.IOptions = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6",
    "p", "br", "hr",
    "strong", "b", "em", "i", "u", "s", "del", "mark", "small", "sub", "sup",
    "ul", "ol", "li", "dl", "dt", "dd",
    "blockquote", "code", "pre", "kbd",
    "a", "img", "figure", "figcaption",
    "table", "caption", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
    "div", "span", "section", "article", "aside", "header", "footer",
    "details", "summary",
  ],
  allowedAttributes: {
    "*": ["class", "id", "dir", "lang", "title"],
    a: ["href", "name", "target", "rel"],
    img: ["src", "srcset", "alt", "width", "height", "loading", "decoding"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan", "scope"],
    ol: ["start", "type", "reversed"],
    details: ["open"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    // Any link that leaves the site gets safe `rel`/`target` values, and
    // `javascript:`-style hrefs have already been dropped by allowedSchemes.
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      if (!/^https?:\/\//i.test(href)) return { tagName, attribs };
      return {
        tagName,
        attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer" },
      };
    },
  },
};

/** Sanitize HTML authored in the admin before rendering it with `set:html`. */
export function sanitizeHtmlContent(dirty?: string | null): string {
  if (!dirty) return "";
  return sanitizeHtml(dirty, options);
}

/**
 * Serialize data for a `<script type="application/ld+json">` block.
 * `JSON.stringify` alone lets a value containing `</script>` break out.
 */
export function toJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
