import { test, expect } from "@playwright/test";
import { makeTestUser, hideDevOverlay, signUpAndSkipOnboarding } from "./helpers";

test.setTimeout(150_000);

test("a movie keeps the context the user arrived with, and saving and rating respond at once", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2edetail"));
  await hideDevOverlay(page);

  await page.goto("/discover?kind=movie");
  const href = await page.locator('a[href^="/movie/"]:has(p)').first().getAttribute("href");

  // An unknown ?from= can't make the page claim a recommendation.
  await page.goto(`${href}?from=made-up`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Recommended for you")).toHaveCount(0);

  await page.goto(`${href}?from=pick`);
  await expect(page.getByText("Tonight's pick for you").first()).toBeVisible();

  // One primary action; the rest are compact.
  await page.getByRole("button", { name: /^Save$/ }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to collection" })).toBeVisible();

  // Rating is one tap, and the Ratings section further down agrees with it.
  await page.locator('button[aria-label="5 stars"]').first().click();
  await expect(page.getByText(/Your rating: 5/)).toBeVisible();
  const ratings = page.getByRole("region", { name: "Ratings" });
  await ratings.scrollIntoViewIfNeeded();
  await expect(ratings.getByRole("img", { name: "5 out of 5 stars" })).toBeVisible();

  // The page ends with somewhere to go.
  await expect(page.getByRole("heading", { name: "What next" })).toBeVisible();
});

test("a series continues from the user's real next episode", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2eseries"));
  await hideDevOverlay(page);

  // Not every series in the catalogue has episode data; find one that does.
  await page.goto("/discover?kind=tv_show");
  const candidates = await page.locator('a[href^="/show/"]:has(p)').evaluateAll((els) => els.map((el) => el.getAttribute("href")!));
  let showHref: string | null = null;
  for (const candidate of candidates.slice(0, 12)) {
    await page.goto(candidate);
    if ((await page.locator('a[href^="/episode/"]').count()) > 0) {
      showHref = candidate;
      break;
    }
  }
  expect(showHref, "a series with episodes").not.toBeNull();

  const start = page.getByRole("link", { name: /^Start/ });
  await expect(start).toBeVisible();
  await start.click();
  await page.waitForURL(/\/episode\//);

  await page.getByRole("button", { name: "Mark watched" }).first().click();
  await expect(page.getByRole("button", { name: "Watched" }).first()).toBeVisible();

  await page.goto(showHref!);
  await expect(page.getByRole("link", { name: /^Continue/ })).toBeVisible();
  await expect(page.getByText(/You've watched 1 of/).first()).toBeVisible();
});

test("music pages lead with their own content", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2emusic"));
  await hideDevOverlay(page);

  await page.goto("/discover?kind=music");
  const albumHref = await page.locator('a[href^="/album/"]').first().getAttribute("href");
  await page.goto(albumHref!);
  await expect(page.getByRole("list", { name: /track list/ })).toBeVisible();

  const songHref = await page.getByRole("list", { name: /track list/ }).locator('a[href^="/song/"]').first().getAttribute("href");
  await page.goto(songHref!);
  // A song's primary action is adding it to a playlist, since Aurora has no player.
  await expect(page.getByRole("button", { name: "Add to playlist" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Play$/ })).toHaveCount(0);
});

test("a missing title gets a clear not-found page", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2enf"));
  await page.goto("/movie/this-movie-does-not-exist");
  await expect(page.getByRole("heading", { name: "We couldn't find that movie" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Search Aurora" })).toBeVisible();
});
