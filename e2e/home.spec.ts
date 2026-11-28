import { test, expect } from "@playwright/test";
import { makeTestUser, hideDevOverlay, signUpAndSkipOnboarding } from "./helpers";

// Rates a dozen titles, then exercises the pick and the mood chips.
test.setTimeout(180_000);

test("a brand-new user gets an honest start, not a pretend-personal Home", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2ehomenew"));
  await hideDevOverlay(page);

  await expect(page.getByRole("heading", { name: "Start building your taste" })).toBeVisible();
  // .first(): in dev, a streamed boundary is briefly present twice while it swaps in.
  await expect(page.getByText(/nothing here is personal/i).first()).toBeVisible();
  // No recommendation, identity or taste summary is claimed without data.
  await expect(page.getByText("Tonight's pick")).toHaveCount(0);
  await expect(page.getByText("Your taste lately")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Popular right now" })).toBeVisible();
});

test("Home becomes personal once there's real taste, and stays interactive", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2ehome"));
  await hideDevOverlay(page);

  for (const genre of ["sci-fi", "drama", "thriller"]) {
    await page.goto(`/discover?kind=movie&genre=${genre}`);
    const hrefs = await page
      .locator('a[href^="/movie/"]:has(p)')
      .evaluateAll((els) => els.slice(0, 4).map((el) => el.getAttribute("href")));
    for (const href of hrefs) {
      await page.goto(href!);
      await page.locator('button[aria-label="5 stars"]').first().click();
      await expect(page.getByText(/Your rating: 5/).first()).toBeVisible();
    }
  }

  await page.goto("/home");
  await expect(page.getByText("Your taste lately").first()).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("link", { name: "Explore your DNA" })).toHaveAttribute("href", "/profile");

  // One pick, with its reasons one click away.
  const title = page.locator("#tonights-pick-title");
  await expect(title).toBeVisible({ timeout: 60_000 });
  const first = (await title.innerText()).trim();
  await page.getByRole("button", { name: "Why this?" }).click();
  await expect(page.locator("#tonights-pick-why li").first()).toBeVisible();

  // The pick isn't repeated in the row directly beneath it.
  const forYou = page.getByRole("region", { name: "Recommended for you" });
  await expect(forYou).toBeVisible();
  await expect(forYou.getByText(first, { exact: true })).toHaveCount(0);

  // "Try another" changes the recommendation in place.
  await page.getByRole("button", { name: "Try another" }).click();
  await expect(title).not.toHaveText(first, { timeout: 30_000 });

  // A mood chip answers on Home and shows how Aurora read it.
  const calm = page.getByRole("button", { name: "Calm", exact: true });
  await calm.click();
  await expect(calm).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Read as:/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Build a full watchlist" })).toHaveAttribute("href", /\/mood\?q=.*&go=1/);
});
