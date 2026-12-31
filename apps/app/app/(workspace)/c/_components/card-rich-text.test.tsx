import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CardRichText } from "./card-rich-text";

it("preserves formatting and web links while removing unsafe content on updates", () => {
  const { container, rerender } = render(
    <CardRichText
      className="prose"
      html={
        '<p><strong>Plan</strong> <a href="https://example.org" onclick="bad()">Read</a></p>'
      }
    />
  );
  expect(screen.getByText("Plan").tagName).toBe("STRONG");
  expect(screen.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.org"
  );
  expect(container.querySelector("[onclick]")).toBeNull();
  rerender(
    <CardRichText
      className="prose"
      html={
        '<img onerror="bad()"><script>bad()</script><a href="javascript:bad()">Unsafe</a>'
      }
    />
  );
  expect(screen.getByText("Unsafe")).not.toHaveAttribute("href");
  expect(container.querySelector("img,script,strong")).toBeNull();
});
