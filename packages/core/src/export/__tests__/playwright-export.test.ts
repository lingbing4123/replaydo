import { describe, expect, it } from 'vitest';
import { DEFAULT_EXPORT_OPTIONS, type ExportOptions } from '@/core/export/options';
import { exportGuideAsPlaywright } from '@/core/export/playwright-export';
import type { Guide, Step } from '@/core/guides/types';

const guide: Guide = {
  id: 'guide-1',
  title: 'Reset your password',
  createdAt: new Date('2025-06-01T00:00:00Z').getTime(),
  updatedAt: new Date('2025-06-01T00:00:00Z').getTime(),
  stepIds: [],
  starred: false,
  deletedAt: null,
};

function makeStep(overrides: Partial<Step> = {}): Step {
  return {
    id: 'step-1',
    guideId: 'guide-1',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test/settings',
    timestamp: guide.createdAt,
    elementMeta: {
      source: 'dom',
      tag: 'button',
      cssSelector: '#save',
      textContent: 'Save',
      ariaLabel: null,
      placeholder: null,
      altText: null,
      name: null,
      role: 'button',
      rect: { x: 0, y: 0, width: 100, height: 40 },
      devicePixelRatio: 1,
    },
    ...overrides,
  };
}

const opts = (overrides: Partial<ExportOptions> = {}): ExportOptions => ({
  ...DEFAULT_EXPORT_OPTIONS,
  ...overrides,
});

describe('exportGuideAsPlaywright TypeScript', () => {
  it('writes a runnable test with a click, screenshot and highlight ring when enabled', () => {
    const script = exportGuideAsPlaywright(guide, [makeStep()], opts({ playwrightScreenshots: true }), 'ts');

    expect(script).toContain("import { test, type Page, type Locator } from '@playwright/test';");
    expect(script).toContain('async function login(page: Page) {');
    expect(script).toContain("test('Reset your password', async ({ page }) => {");
    expect(script).toContain("await page.goto('https://app.test/settings');");
    expect(script).toContain('// await login(page);');
    expect(script.indexOf("await page.goto('https://app.test/settings');")).toBeLessThan(
      script.indexOf('// await login(page);'),
    );
    expect(script.indexOf('// await login(page);')).toBeLessThan(
      script.indexOf("const step01 = page.locator('#save');"),
    );
    expect(script).toContain('await highlight(step01);');
    expect(script).toContain("border: '3.5px dashed #4F46E5'");
    expect(script).toContain("borderRadius: radius + 'px'");
    expect(script).not.toContain('boxShadow');
    expect(script).toContain("await page.screenshot({ path: shotPrefix + '_step-01.png' });");
    expect(script).toContain("const shotPrefix = 'screenshots/' + stamp + '_' + filePrefix;");
    expect(script).toContain("const filePrefix = test.info().file.split(/[\\\\/]/).pop()!.replace(/\\.[^.]+$/, '');");
    expect(script).toContain('const now = new Date();');
    expect(script.indexOf('const now = new Date();')).toBeLessThan(script.indexOf('const stamp ='));
    expect(script.indexOf('const stamp =')).toBeLessThan(script.indexOf('const filePrefix ='));
    expect(script.indexOf('const filePrefix =')).toBeLessThan(script.indexOf('const shotPrefix ='));
    expect(script).toContain('await clearHighlight(step01);');
    expect(script).toContain('await step01.click();');
    expect(script.indexOf('await highlight(step01);')).toBeLessThan(script.indexOf('await step01.click();'));
  });

  it('leaves screenshots and markers out by default', () => {
    const script = exportGuideAsPlaywright(guide, [makeStep()], opts(), 'ts');

    expect(script).not.toContain('screenshot');
    expect(script).not.toContain('highlight');
    expect(script).toContain("import { test, type Page } from '@playwright/test';");
  });

  it('fills a field and uses an environment variable for redacted input', () => {
    const typed = makeStep({ action: 'input', inputValue: 'Ada' });
    const redacted = makeStep({ id: 'step-2', index: 1, action: 'input', inputRedacted: true });

    const script = exportGuideAsPlaywright(guide, [typed, redacted], opts(), 'ts');

    expect(script).toContain("await step01.fill('Ada');");
    expect(script).toContain("const step02Value = process.env.STEP_02_VALUE ?? '';");
    expect(script).toContain('await step02.fill(step02Value);');
  });

  it('navigates and presses keys', () => {
    const nav = makeStep({ id: 'step-1', action: 'navigate', url: 'https://app.test/home', elementMeta: undefined });
    const key = makeStep({ id: 'step-2', index: 1, action: 'keydown:Ctrl+S' });

    const script = exportGuideAsPlaywright(guide, [nav, key], opts(), 'ts');

    expect(script).toContain("await page.goto('https://app.test/home');");
    expect(script).toContain("await page.keyboard.press('Control+S');");
    expect(script.match(/page\.goto\(/g)).toHaveLength(1);
  });

  it('comments unsupported actions and skips steps marked skip on replay', () => {
    const drag = makeStep({ id: 'step-1', action: 'drag' });
    const skipped = makeStep({ id: 'step-2', index: 1, skipRule: { mode: 'manual', skip: true } });

    const script = exportGuideAsPlaywright(guide, [drag, skipped], opts(), 'ts');

    expect(script).toContain('// Unsupported action: drag');
    expect(script).not.toContain('step02');
  });

  it('maps semantic locators to Playwright getters', () => {
    const roleStep = makeStep({
      elementMeta: {
        ...makeStep().elementMeta!,
        cssSelector: '.save-btn',
        id: null,
      },
    });
    const labelStep = makeStep({
      id: 'step-2',
      index: 1,
      elementMeta: {
        ...makeStep().elementMeta!,
        cssSelector: '.search',
        id: null,
        ariaLabel: 'Search',
        role: null,
        tag: 'input',
        inputType: 'search',
      },
    });
    const placeholderStep = makeStep({
      id: 'step-3',
      index: 2,
      elementMeta: {
        ...makeStep().elementMeta!,
        cssSelector: '.email',
        id: null,
        ariaLabel: null,
        placeholder: 'Email',
        textContent: null,
        role: null,
        tag: 'input',
        inputType: 'email',
      },
    });

    const script = exportGuideAsPlaywright(guide, [roleStep, labelStep, placeholderStep], opts(), 'ts');

    expect(script).toContain("page.getByRole('button', { name: 'Save' })");
    expect(script).toContain("page.getByLabel('Search')");
    expect(script).toContain("page.getByPlaceholder('Email')");
  });

  it('strips private-use glyphs from locator names', () => {
    const step = makeStep({
      elementMeta: {
        ...makeStep().elementMeta!,
        cssSelector: '.more',
        id: null,
        tag: 'a',
        href: 'https://app.test/more',
        role: null,
        textContent: '更多 \uE000',
      },
    });

    const ts = exportGuideAsPlaywright(guide, [step], opts(), 'ts');
    const py = exportGuideAsPlaywright(guide, [step], opts(), 'python');

    expect(ts).toContain("page.getByRole('link', { name: '更多' })");
    expect(py).toContain('page.get_by_role("link", name="更多")');
  });

  it('omits screenshots and highlight helpers when screenshots are off', () => {
    const script = exportGuideAsPlaywright(guide, [makeStep()], opts({ playwrightScreenshots: false }), 'ts');

    expect(script).not.toContain('screenshot');
    expect(script).not.toContain('highlight');
    expect(script).toContain("import { test, type Page } from '@playwright/test';");
  });
});

describe('exportGuideAsPlaywright Python', () => {
  it('writes a runnable script with a click, screenshot and highlight ring when enabled', () => {
    const script = exportGuideAsPlaywright(guide, [makeStep()], opts({ playwrightScreenshots: true }), 'python');

    expect(script).toContain('from playwright.sync_api import sync_playwright');
    expect(script).toContain('def run():');
    expect(script).toContain('def login(page):');
    expect(script).toContain('page.goto("https://app.test/settings")');
    expect(script).toContain('        # login(page)');
    expect(script.indexOf('page.goto("https://app.test/settings")')).toBeLessThan(
      script.indexOf('        # login(page)'),
    );
    expect(script).toContain('step_01 = page.locator("#save")');
    expect(script).toContain('highlight(step_01)');
    expect(script).toContain('page.screenshot(path=shot_prefix + "_step-01.png")');
    expect(script).toContain('from datetime import datetime');
    expect(script).toContain('import os');
    expect(script).toContain('file_prefix = os.path.splitext(os.path.basename(__file__))[0]');
    expect(script).toContain('shot_prefix = "screenshots/" + stamp + "_" + file_prefix');
    expect(script.indexOf('stamp = datetime.now()')).toBeLessThan(script.indexOf('file_prefix ='));
    expect(script.indexOf('file_prefix =')).toBeLessThan(script.indexOf('shot_prefix ='));
    expect(script).toContain('clear_highlight(step_01)');
    expect(script).toContain('step_01.click()');
  });

  it('imports os and reads the environment for redacted input', () => {
    const redacted = makeStep({ action: 'input', inputRedacted: true });

    const script = exportGuideAsPlaywright(guide, [redacted], opts(), 'python');

    expect(script).toContain('import os');
    expect(script).toContain('step_01_value = os.environ.get("STEP_01_VALUE", "")');
    expect(script).toContain('step_01.fill(step_01_value)');
  });

  it('navigates and presses keys', () => {
    const nav = makeStep({ id: 'step-1', action: 'navigate', url: 'https://app.test/home', elementMeta: undefined });
    const key = makeStep({ id: 'step-2', index: 1, action: 'keydown:Ctrl+S' });

    const script = exportGuideAsPlaywright(guide, [nav, key], opts(), 'python');

    expect(script).toContain('page.goto("https://app.test/home")');
    expect(script).toContain('page.keyboard.press("Control+S")');
  });

  it('writes assertions for steps that have them', () => {
    const steps = [
      makeStep({ assertion: { kind: 'exists' } }),
      makeStep({ id: 'step-2', index: 1, assertion: { kind: 'text-equals', value: 'Saved' } }),
      makeStep({ id: 'step-3', index: 2, assertion: { kind: 'text-contains', value: 'Sav' } }),
      makeStep({
        id: 'step-4',
        index: 3,
        action: 'input',
        inputValue: 'Ada',
        assertion: { kind: 'value-equals', value: 'Ada' },
      }),
    ];

    const ts = exportGuideAsPlaywright(guide, steps, opts(), 'ts');
    const py = exportGuideAsPlaywright(guide, steps, opts(), 'python');

    expect(ts).toContain("import { test, expect, type Page } from '@playwright/test';");
    expect(ts).toContain('await expect(step01).toBeVisible();');
    expect(ts).toContain("await expect(step02).toHaveText('Saved');");
    expect(ts).toContain("await expect(step03).toContainText('Sav');");
    expect(ts).toContain("await expect(step04).toHaveValue('Ada');");
    expect(py).toContain('from playwright.sync_api import expect, sync_playwright');
    expect(py).toContain('expect(step_01).to_be_visible()');
    expect(py).toContain('expect(step_02).to_have_text("Saved")');
    expect(py).toContain('expect(step_03).to_contain_text("Sav")');
    expect(py).toContain('expect(step_04).to_have_value("Ada")');
  });
});
