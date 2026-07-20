import { expect, test } from "@playwright/test";

test("onboarding creates a map and a completed City Visit changes it", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByTestId("onboarding-wizard")).toHaveAttribute("data-hydrated", "true");
  await page.getByLabel("Your name").fill("Leo");

  const languages = [
    ["English", "en", "fluent"], ["German", "de", "fluent"], ["French", "fr", "fluent"],
    ["Luxembourgish", "lb", "fluent"], ["Portuguese", "pt", "conversational"],
    ["Italian", "it", "conversational"],
  ];
  for (let index = 0; index < languages.length; index += 1) {
    if (index > 0) await page.getByRole("button", { name: "+ Add another language" }).click();
    await page.getByLabel(`Language ${index + 1}`, { exact: true }).selectOption(languages[index][1]);
    await page.getByLabel(`Language ${index + 1} level`).selectOption(languages[index][2]);
  }
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Target language").selectOption("ro");
  await page.getByLabel("Your current level in the target").selectOption("new");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder(/converse naturally/i).fill("Converse naturally with Romanian friends and my girlfriend.");
  await page.getByRole("button", { name: "Create my map" }).click();

  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByText("The first trail is visible.")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(6);
  await expect(page.getByLabel("Guide explanation language")).toHaveValue("fr");
  await page.getByRole("link", { name: "Begin here" }).click();
  await expect(page.getByText("A connected lesson")).toBeVisible();
  await expect(page.getByText(/which opening fits better/i)).toBeVisible();
  await page.getByRole("button", { name: "Let me try" }).click();
  await expect(page.getByText(/Model: Bună/)).toBeVisible();
  await page.getByLabel("Message your Guide").fill("Bună, sunt Leo.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/try the short interaction independently/i)).toBeVisible();
  await page.getByRole("button", { name: "Attempt challenge" }).click();
  await expect(page.getByRole("button", { name: "Finish Visit" })).toBeVisible();
  await page.getByRole("button", { name: "Finish Visit" }).click();
  await expect(page.getByText("What changed")).toBeVisible();
  await page.getByRole("link", { name: "Return to map" }).click();
  await expect(page.getByText("discovered", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("getting around", { exact: true }).first()).toBeVisible();
});
