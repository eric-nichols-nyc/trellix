"use client";

import DOMPurify from "dompurify";
import { useCallback } from "react";

const webLink = /^https?:\/\//i;

// Keep rich text out of the server HTML and insert only sanitized DOM nodes.
export function CardRichText({
  html,
  className,
}: {
  html: string;
  className: string;
}) {
  const render = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) {
        return;
      }
      const content = DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
          "a",
          "b",
          "blockquote",
          "br",
          "code",
          "del",
          "em",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "hr",
          "i",
          "li",
          "ol",
          "p",
          "pre",
          "s",
          "span",
          "strong",
          "sub",
          "sup",
          "u",
          "ul",
        ],
        ALLOWED_ATTR: ["href", "title", "start"],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
        ALLOWED_URI_REGEXP: webLink,
        RETURN_DOM_FRAGMENT: true,
      });
      element.replaceChildren(content ?? "");
    },
    [html]
  );
  return <div className={className} ref={render} />;
}
