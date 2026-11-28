import { test, expect } from "@playwright/test";
import { makeTestUser, hideDevOverlay, signUpAndSkipOnboarding } from "./helpers";

test.describe("search", () => {
  test.beforeEach(async ({ page }) => {
    await signUpAndSkipOnboarding(page, makeTestUser("e2esearch"));
    await hideDevOverlay(page);
  });

  const field = (page: import("@playwright/test").Page) => page.getByRole("combobox", { name: "Search Aurora" });

  test("shows discovery before typing, then live results across content types", async ({ page }) => {
    await page.goto("/search");

    // .first(): while the dev server is still compiling, React's streamed
    // suspense fallback can briefly leave a hidden second copy of the page in
    // the DOM, and a strict-mode violation throws rather than retrying.
    await expect(page.getByText("Popular right now").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Explore a mood" })).toBeVisible();

    await field(page).fill("Radiohead");

    // No submit needed: results arrive as you type, grouped by type.
    await expect(page.getByRole("tab", { name: /^All/ }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Best match" })).toBeVisible();
    await expect(page.getByText("Radiohead").first()).toBeVisible();
  });

  test("tolerates typos and offers the correction", async ({ page }) => {
    await page.goto("/search");
    await field(page).fill("interstelar");

    await expect(page.getByRole("button", { name: "Interstellar" })).toBeVisible(); // Did you mean
    await expect(page.locator('main a[href^="/movie/interstellar"]').first()).toBeVisible();
  });

  test("shows a helpful no-results state for a nonsense query", async ({ page }) => {
    await page.goto("/search");
    await field(page).fill("zzzznonexistentquery9999");

    await expect(page.getByText(/No exact matches for/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Describe it to Aurora instead" })).toBeVisible();
  });

  test("keyboard: arrow to a suggestion and open it with Enter", async ({ page }) => {
    await page.goto("/search");
    await field(page).fill("Interstellar");
    const listbox = page.getByRole("listbox", { name: "Suggestions" });
    await expect(listbox.getByRole("option").first()).toBeVisible();

    await field(page).press("ArrowDown");
    await expect(listbox.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
    await field(page).press("Enter");
    await page.waitForURL(/\/(movie|show|album|artist|song|episode)\//);
  });

  test("filters narrow results on the server and stay visible", async ({ page }) => {
    await page.goto("/search?q=dark&type=movie&minStars=4");
    await expect(page.getByRole("list", { name: "Active filters" }).getByText("4★ and up")).toBeVisible();
    // Only films rated 8/10 (4 stars) or more remain.
    await expect(page.getByRole("tab", { name: /^Movies/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: "Remove filter: 4★ and up" }).click();
    await expect(page).not.toHaveURL(/minStars/);
  });

  test("remembers a committed search, and it can be removed", async ({ page }) => {
    await page.goto("/search");
    await field(page).fill("Breaking Bad");
    // Typing alone isn't remembered; committing with Enter is.
    await field(page).press("Enter");
    await expect(page.getByRole("tab", { name: /^All/ }).first()).toBeVisible();

    await page.goto("/search");
    await expect(page.getByText("Recent searches").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Breaking Bad", exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Remove Breaking Bad from recent searches" }).click();
    // Scoped to recents: other members' searches may legitimately trend the same query.
    await expect(page.getByRole("button", { name: "Remove Breaking Bad from recent searches" })).toHaveCount(0);
  });

  test("a query typed before the page is interactive still runs", async ({ page }) => {
    // Hold the JavaScript back, as on a slow connection, and type straight away.
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await route.continue();
    });
    await page.goto("/search", { waitUntil: "domcontentloaded" });
    await field(page).fill("Radiohead");
    await expect(page.getByRole("tab", { name: /^All/ }).first()).toBeVisible({ timeout: 20_000 });
  });
});
