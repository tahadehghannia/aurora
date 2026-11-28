import { test, expect } from "@playwright/test";
import { makeTestUser, hideDevOverlay, signUpAndSkipOnboarding } from "./helpers";

test("Profile is a first-class destination in the sidebar, and collapsing is remembered", async ({ page }) => {
  await signUpAndSkipOnboarding(page, makeTestUser("e2enav"));
  await hideDevOverlay(page);

  const sidebar = page.locator("aside");
  // Profile is a labelled link into the Entertainment Identity, not an avatar menu.
  const profile = sidebar.getByRole("link", { name: /^Profile/ });
  await expect(profile).toBeVisible();
  await profile.click();
  await page.waitForURL(/\/profile$/);
  await expect(profile).toHaveAttribute("aria-current", "page");

  // Settings is separate from Profile, and owns its own active state.
  await sidebar.getByRole("link", { name: "Settings" }).click();
  await page.waitForURL(/\/profile\/settings/);
  await expect(sidebar.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
  await expect(profile).not.toHaveAttribute("aria-current", "page");

  // Collapsing keeps every destination reachable and survives a reload.
  await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(sidebar.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await page.reload();
  await expect(page.locator("aside").getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await expect(page.locator("aside").getByRole("link", { name: /^Profile/ })).toBeVisible();
  await page.locator("aside").getByRole("button", { name: "Expand sidebar" }).click();
});

test("on phones, Profile is one of the five primary tabs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpAndSkipOnboarding(page, makeTestUser("e2enavm"));
  await hideDevOverlay(page);
  const tabs = page.getByRole("navigation", { name: "Primary" });
  await expect(tabs.getByRole("link")).toHaveCount(5);
  await tabs.getByRole("link", { name: /^Profile/ }).click();
  await page.waitForURL(/\/profile$/);
});
