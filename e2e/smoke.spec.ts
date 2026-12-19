import { expect, test, type Page } from "@playwright/test";

/** Collect console errors / uncaught exceptions for the lifetime of a page. */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

const A1_TOTAL = "$2,028.12";
const A1_UPRIGHT_SKU = "NF096-42-1533-0805S3H45";

async function openBom(page: Page) {
  await page.getByRole("button", { name: "Quantities & BOM" }).click();
  await expect(page.getByRole("table", { name: "Bill of materials" })).toBeVisible();
}

test.describe("RackCraft Studio Pro smoke", () => {
  test("BOM shows CBOS SKUs, cost hints, price basis and catalog total", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /RackCraft/ })).toBeVisible();
    await openBom(page);

    await expect(page.getByText("Price basis:")).toBeVisible();
    const table = page.getByRole("table", { name: "Bill of materials" });
    await expect(table.getByLabel("Part number for Upright Frame")).toHaveValue(A1_UPRIGHT_SKU);
    await expect(table.getByLabel("Part number for Step Beam")).toHaveValue("NB096-40-16-4P");
    await expect(table.getByLabel("Part number for Wire Decking")).toHaveValue(
      "NWDS4246-316-6254-WF15",
    );
    await expect(page.getByText("$2,028.12").first()).toBeVisible();
    await expect(table.getByText("CBOS · cost $86.20")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("manual part numbers survive a resize; a CBOS SKU reprices from the catalog", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto("/");

    // Set a custom upright number, then resize the frame: it must stay.
    await openBom(page);
    const table = page.getByRole("table", { name: "Bill of materials" });
    const uprightPn = table.getByLabel("Part number for Upright Frame");
    await uprightPn.fill("SHOP-UPRIGHT-9");
    await expect(uprightPn).toHaveValue("SHOP-UPRIGHT-9");

    await page.getByRole("button", { name: "2D Elevation" }).click();
    const height = page.getByLabel("frame height", { exact: true });
    await height.fill("144");
    await height.blur();
    await openBom(page);
    await expect(uprightPn).toHaveValue("SHOP-UPRIGHT-9");

    // Entering a real CBOS SKU looks up its retail price and clears "custom price".
    const uprightPrice = table.getByLabel("Unit price for Upright Frame");
    await uprightPn.fill("NF144-42-1533-0805S3H45");
    await uprightPn.blur();
    await expect(uprightPrice).toHaveValue("144");
    await expect(table.getByText("Custom price", { exact: true })).toHaveCount(0);

    // An unknown SKU keeps the price and is marked custom.
    await uprightPn.fill("NOT-A-REAL-SKU");
    await uprightPn.blur();
    await expect(table.getByText("Custom price", { exact: true })).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("New Layout confirmation is a modal dialog that closes on Escape", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    const height = page.getByLabel("frame height", { exact: true });
    await height.fill("120");
    await height.blur();

    await page.getByRole("button", { name: "New Layout" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Start a new layout?")).toBeVisible();
    // Focus starts inside the dialog (Radix focus trap).
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(height).toHaveValue("120");
    expect(errors).toEqual([]);
  });

  test("secondary actions live in a More menu below xl and the page does not overflow", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1040, height: 720 });
    await page.goto("/");

    await expect(page.getByRole("button", { name: "More actions" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Import floor plan" })).toBeHidden();

    await page.getByRole("button", { name: "More actions" }).click();
    const menu = page.getByRole("menu", { name: "More actions" });
    await expect(menu).toBeVisible();
    for (const label of [
      /Save as/,
      /Import floor plan/,
      /Floor plan \(PDF\)/,
      /Layout file/,
      /Print/,
    ]) {
      await expect(menu.getByRole("menuitem", { name: label })).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("BOM table keeps the Total column in view at 1024 px", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");
    await openBom(page);

    const totalHeader = page.getByRole("columnheader", { name: "Total" });
    await expect(totalHeader).toBeVisible();
    const box = await totalHeader.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(1024 + 1);
    await expect(page.getByText("Scroll the table sideways")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("PDF export downloads a file from the More menu", async ({ page }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await page.goto("/");
    await page.getByRole("button", { name: "More actions" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: /Floor plan \(PDF\)/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  });

  test("saving a design into a project persists across reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("New project name").fill("Smoke Project");
    await dialog.getByRole("button", { name: "Create" }).click();
    await dialog.getByLabel("Design name").fill("Smoke Layout");
    await dialog.getByRole("button", { name: "Save as", exact: true }).click();
    await expect(page.getByText("Saved “Smoke Layout”")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.reload();
    await expect(page.getByText(/Smoke Project/).first()).toBeVisible();
    await expect(page.getByText(/Smoke Layout/).first()).toBeVisible();
  });

  test("mobile 390 px: bottom tab bar, no horizontal overflow, BOM reachable", async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /RackCraft/ })).toBeVisible();
    const bottomNav = page.getByRole("navigation", { name: "Studio views" }).last();
    await expect(bottomNav).toBeVisible();
    await bottomNav.getByRole("button", { name: "BOM" }).click();
    // Phones get stacked BOM cards; the wide table is hidden.
    await expect(page.getByRole("table", { name: "Bill of materials" })).toBeHidden();
    await expect(page.getByRole("heading", { name: "Component quantities" })).toBeVisible();
    await expect(page.locator("ul li").filter({ hasText: /Upright Frame/ }).first()).toBeVisible();
    await expect(page.getByText("Price basis:")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("configuration pane collapses and expands on desktop", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Configuration specs")).toBeVisible();
    await page.getByRole("button", { name: "Collapse configuration specs" }).click();
    await expect(page.getByText("Configuration specs")).toBeHidden();
    await page.getByRole("button", { name: "Expand configuration specs" }).click();
    await expect(page.getByText("Configuration specs")).toBeVisible();
  });

  test("every visible form control and button has an accessible name", async ({ page }) => {
    await page.goto("/");
    // Also visit BOM so its inputs are included.
    await openBom(page);
    const audit = await page.evaluate(() => {
      const unlabeled: string[] = [];
      document.querySelectorAll<HTMLElement>("input, select, textarea").forEach((el) => {
        if (el.offsetParent === null) return;
        const input = el as HTMLInputElement;
        if (input.type === "hidden") return;
        const hasLabel =
          (input.labels && input.labels.length > 0) ||
          input.getAttribute("aria-label") ||
          input.getAttribute("aria-labelledby") ||
          input.getAttribute("title");
        if (!hasLabel) unlabeled.push(el.outerHTML.slice(0, 90));
      });
      const unnamedButtons: string[] = [];
      document.querySelectorAll<HTMLElement>('button, [role="button"]').forEach((el) => {
        if (el.offsetParent === null) return;
        const name = (
          el.innerText ||
          el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          ""
        ).trim();
        if (!name) unnamedButtons.push(el.outerHTML.slice(0, 90));
      });
      return { unlabeled, unnamedButtons };
    });
    expect(audit.unlabeled).toEqual([]);
    expect(audit.unnamedButtons).toEqual([]);
  });
});
