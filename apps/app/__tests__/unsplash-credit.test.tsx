import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { UnsplashCredit } from "@/app/(workspace)/_components/unsplash-credit";
import { getBoardBackgroundStyle } from "@/lib/board/get-board-background-style";

const image =
  "https://images.unsplash.com/photo-101?ixid=sample#unsplash=photo_author&name=Photo+Author";

it("links the persisted photo credit to the author and Unsplash", () => {
  render(<UnsplashCredit image={image} />);
  expect(
    screen.getByRole("link", { name: "Photo Author" }).getAttribute("href")
  ).toBe(
    "https://unsplash.com/@photo_author?utm_source=trellix&utm_medium=referral"
  );
  expect(
    screen.getByRole("link", { name: "Unsplash" }).getAttribute("href")
  ).toBe("https://unsplash.com/?utm_source=trellix&utm_medium=referral");
  expect(
    getBoardBackgroundStyle({
      backgroundImage: image,
      backgroundColor: "#0C66E4",
    })
  ).toEqual({
    backgroundColor: "#0C66E4",
    backgroundImage: `url("${image}")`,
  });
});

it("leaves manual backgrounds alone and ignores unsafe attribution", () => {
  for (const src of [
    null,
    "/local.jpg",
    image.split("#")[0],
    image.replace("photo_author", "../admin"),
    image.replace(".com/", ".com.example/"),
  ]) {
    const { container } = render(<UnsplashCredit image={src} />);
    expect(container.childElementCount).toBe(0);
  }
});
