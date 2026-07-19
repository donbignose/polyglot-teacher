import { expect, test } from "@playwright/test";

test("onboarding creates a map and one Encounter changes it", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByTestId("onboarding-wizard")).toHaveAttribute("data-hydrated", "true");
  await page.getByLabel("Your name").fill("Leo");

  const languages = [
    ["English", "en", "fluent"], ["German", "de", "fluent"], ["French", "fr", "fluent"],
    ["Luxembourgish", "lb", "fluent"], ["Portuguese", "pt", "conversational"],
    ["Italian", "it", "conversational"], ["Romanian", "ro", "new"],
  ];
  for (let index = 0; index < languages.length; index += 1) {
    if (index > 0) await page.getByRole("button", { name: "+ Add another language" }).click();
    await page.getByLabel(`Language ${index + 1}`, { exact: true }).fill(languages[index][0]);
    await page.getByLabel(`Language ${index + 1} code`).fill(languages[index][1]);
    await page.getByLabel(`Language ${index + 1} level`).selectOption(languages[index][2]);
  }
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Target language").selectOption("ro");
  await page.getByLabel("Explanation language").selectOption("en");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder(/converse naturally/i).fill("Converse naturally with Romanian friends and my girlfriend.");
  await page.getByRole("button", { name: "Create my map" }).click();

  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByText("The first trail is visible.")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(6);
  await page.getByRole("link", { name: "Begin here" }).click();
  await expect(page.getByText("A meaningful first passage")).toBeVisible();
  await page.getByLabel("Your attempt").fill("I need a model, but I can try.");
  await page.getByRole("button", { name: "Offer my attempt" }).click();
  await expect(page.getByText(/recorded as Learner Evidence/)).toBeVisible();
  await page.getByRole("link", { name: "See the changed map" }).click();
  await expect(page.getByText("discovered", { exact: true }).first()).toBeVisible();
});
