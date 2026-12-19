import { DEFAULT_EXPORT_OPTIONS, type ExportOptions } from '@/core/export/options';
import { firstStepUrl } from '@/core/export/utils';
import { effectiveSteps } from '@/core/guideme/effective-steps';
import { isReplayable } from '@/core/guideme/session';
import { isBlock, stepNumbers } from '@/core/guides/blocks';
import { sanitizeGuideTitle } from '@/core/guides/title';
import type { Guide, Step } from '@/core/guides/types';
import type { Locator } from '@/core/replay/locator';
import { locatorsFor } from '@/core/replay/locators-for';
import { recordedRole } from '@/core/replay/recorded-role';
import { MIN_TARGET_RING_PX, TARGET_RADIUS, TARGET_STROKE } from '@/core/screenshot/target-ring';
import { DEFAULT_TARGET_COLOR } from '@/core/screenshot/types';

export type PlaywrightLanguage = 'ts' | 'python';

const KEY_ACTION = 'keydown:';

const MODIFIER_KEYS: Record<string, string> = {
  ctrl: 'Control',
  control: 'Control',
  '⌃': 'Control',
  alt: 'Alt',
  option: 'Alt',
  altgr: 'Alt',
  '⌥': 'Alt',
  shift: 'Shift',
  '⇧': 'Shift',
  meta: 'Meta',
  cmd: 'Meta',
  command: 'Meta',
  commandorcontrol: 'Meta',
  cmdorctrl: 'Meta',
  super: 'Meta',
  '⌘': 'Meta',
};

const KEY_NAMES: Record<string, string> = {
  Spacebar: 'Space',
  Esc: 'Escape',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Del: 'Delete',
};

interface StepPlan {
  number: number;
  step: Step;
  action: 'click' | 'fill' | 'key' | 'nav' | 'unsupported';
  locator?: Locator;
  value?: string;
  key?: string;
  button?: 'middle';
  redacted?: boolean;
}

function playwrightKey(combo: string): string | null {
  const plus = combo.endsWith('++') ? '+' : null;
  const source = plus ? combo.slice(0, -2) : combo;
  const tokens = source.match(/[⌃⌥⇧⌘]|[^+⌃⌥⇧⌘]+/g) ?? [];
  const parts: string[] = [];
  let key = plus;
  for (const token of tokens) {
    const modifier = MODIFIER_KEYS[token.toLowerCase()];
    if (modifier) parts.push(modifier);
    else key = token;
  }
  if (!key) return null;
  const named = KEY_NAMES[key] ?? (key === ' ' ? 'Space' : key);
  return [...parts, named].join('+');
}

function planSteps(steps: Step[], numbers: Map<string, number>): StepPlan[] {
  const plans: StepPlan[] = [];
  for (const step of steps) {
    if (isBlock(step)) continue;
    const number = numbers.get(step.id) ?? 0;
    if (step.action === 'navigate') {
      if (step.url) plans.push({ number, step, action: 'nav', value: step.url });
      else plans.push({ number, step, action: 'unsupported' });
      continue;
    }
    if (!isReplayable(step) || !step.elementMeta) {
      plans.push({ number, step, action: 'unsupported' });
      continue;
    }
    const locator = locatorsFor(step.elementMeta)[0];
    if (!locator) {
      plans.push({ number, step, action: 'unsupported' });
      continue;
    }
    if (step.action === 'click') {
      plans.push({ number, step, action: 'click', locator });
    } else if (step.action === 'auxclick') {
      plans.push({ number, step, action: 'click', locator, button: 'middle' });
    } else if (step.action === 'input') {
      plans.push({
        number,
        step,
        action: 'fill',
        locator,
        value: step.inputValue ?? '',
        redacted: step.inputRedacted === true,
      });
    } else if (step.action.startsWith(KEY_ACTION)) {
      const key = playwrightKey(step.action.slice(KEY_ACTION.length));
      if (key) plans.push({ number, step, action: 'key', locator, key });
      else plans.push({ number, step, action: 'unsupported' });
    } else {
      plans.push({ number, step, action: 'unsupported' });
    }
  }
  return plans;
}

function tsQuote(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}

function pyQuote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}

function cleanName(value: string): string {
  return value
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tsLocator(step: Step, locator: Locator): string {
  const meta = step.elementMeta;
  const name = cleanName(locator.label);
  if (locator.strategy === 'role' && meta) {
    const role = recordedRole(meta);
    if (role) {
      return name ? `page.getByRole(${tsQuote(role)}, { name: ${tsQuote(name)} })` : `page.getByRole(${tsQuote(role)})`;
    }
  }
  if (locator.strategy === 'aria-label' && name) return `page.getByLabel(${tsQuote(name)})`;
  if (locator.strategy === 'placeholder' && name) return `page.getByPlaceholder(${tsQuote(name)})`;
  return `page.locator(${tsQuote(locator.selector)})`;
}

function pyLocator(step: Step, locator: Locator): string {
  const meta = step.elementMeta;
  const name = cleanName(locator.label);
  if (locator.strategy === 'role' && meta) {
    const role = recordedRole(meta);
    if (role) {
      return name ? `page.get_by_role(${pyQuote(role)}, name=${pyQuote(name)})` : `page.get_by_role(${pyQuote(role)})`;
    }
  }
  if (locator.strategy === 'aria-label' && name) return `page.get_by_label(${pyQuote(name)})`;
  if (locator.strategy === 'placeholder' && name) return `page.get_by_placeholder(${pyQuote(name)})`;
  return `page.locator(${pyQuote(locator.selector)})`;
}

function stepComment(step: Step, number: number, prefix: string): string {
  const text = step.description.replace(/\s+/g, ' ').trim();
  return `${prefix} Step ${String(number).padStart(2, '0')}: ${text}`;
}

function screenshotSuffix(number: number): string {
  return `_step-${String(number).padStart(2, '0')}.png`;
}

const TS_HIGHLIGHT_HELPERS = `async function highlight(locator: Locator) {
  await locator.evaluate((el) => {
    const ring = document.createElement('div');
    ring.setAttribute('data-replaydo-highlight', '');
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, ${MIN_TARGET_RING_PX});
    const height = Math.max(rect.height, ${MIN_TARGET_RING_PX});
    const radius = Math.min(${TARGET_RADIUS}, Math.min(width, height) / 2);
    Object.assign(ring.style, {
      position: 'fixed',
      left: (rect.left - (width - rect.width) / 2) + 'px',
      top: (rect.top - (height - rect.height) / 2) + 'px',
      width: width + 'px',
      height: height + 'px',
      border: '${TARGET_STROKE}px dashed ${DEFAULT_TARGET_COLOR}',
      borderRadius: radius + 'px',
      pointerEvents: 'none',
      zIndex: '2147483647',
    });
    document.body.appendChild(ring);
  });
}

async function clearHighlight(locator: Locator) {
  await locator.evaluate(() => {
    document.querySelectorAll('[data-replaydo-highlight]').forEach((node) => node.remove());
  });
}`;

const PY_HIGHLIGHT_HELPERS = `def highlight(locator):
    locator.evaluate("""(el) => {
      const ring = document.createElement('div');
      ring.setAttribute('data-replaydo-highlight', '');
      const rect = el.getBoundingClientRect();
      const width = Math.max(rect.width, ${MIN_TARGET_RING_PX});
      const height = Math.max(rect.height, ${MIN_TARGET_RING_PX});
      const radius = Math.min(${TARGET_RADIUS}, Math.min(width, height) / 2);
      Object.assign(ring.style, {
        position: 'fixed',
        left: (rect.left - (width - rect.width) / 2) + 'px',
        top: (rect.top - (height - rect.height) / 2) + 'px',
        width: width + 'px',
        height: height + 'px',
        border: '${TARGET_STROKE}px dashed ${DEFAULT_TARGET_COLOR}',
        borderRadius: radius + 'px',
        pointerEvents: 'none',
        zIndex: '2147483647',
      });
      document.body.appendChild(ring);
    }""")


def clear_highlight(locator):
    locator.evaluate("""() => {
      document.querySelectorAll('[data-replaydo-highlight]').forEach((node) => node.remove());
    }""")`;

function tsAssertion(step: Step, name: string): string[] {
  const assertion = step.assertion;
  if (!assertion) return [];
  if (assertion.kind === 'exists') return [`await expect(${name}).toBeVisible();`];
  const value = tsQuote(assertion.value ?? '');
  if (assertion.kind === 'text-equals') return [`await expect(${name}).toHaveText(${value});`];
  if (assertion.kind === 'text-contains') return [`await expect(${name}).toContainText(${value});`];
  return [`await expect(${name}).toHaveValue(${value});`];
}

function pyAssertion(step: Step, name: string): string[] {
  const assertion = step.assertion;
  if (!assertion) return [];
  if (assertion.kind === 'exists') return [`expect(${name}).to_be_visible()`];
  const value = pyQuote(assertion.value ?? '');
  if (assertion.kind === 'text-equals') return [`expect(${name}).to_have_text(${value})`];
  if (assertion.kind === 'text-contains') return [`expect(${name}).to_contain_text(${value})`];
  return [`expect(${name}).to_have_value(${value})`];
}

function tsStepLines(plan: StepPlan, opts: ExportOptions): string[] {
  const lines: string[] = [stepComment(plan.step, plan.number, '//')];
  const shots = opts.playwrightScreenshots;
  const ring = shots;
  const shot = `await page.screenshot({ path: shotPrefix + ${tsQuote(screenshotSuffix(plan.number))} });`;

  if (plan.action === 'unsupported') {
    lines.push(`// Unsupported action: ${plan.step.action}`);
    return lines;
  }
  if (plan.action === 'nav') {
    lines.push(`await page.goto(${tsQuote(plan.value ?? '')});`);
    if (shots) lines.push(shot);
    return lines;
  }

  const name = `step${String(plan.number).padStart(2, '0')}`;
  const locator = tsLocator(plan.step, plan.locator!);
  lines.push(`const ${name} = ${locator};`);

  if (plan.action === 'fill') {
    if (plan.redacted) {
      lines.push(`const ${name}Value = process.env.STEP_${String(plan.number).padStart(2, '0')}_VALUE ?? '';`);
      lines.push(`await ${name}.fill(${name}Value);`);
    } else {
      lines.push(`await ${name}.fill(${tsQuote(plan.value ?? '')});`);
    }
    if (shots) {
      if (ring) lines.push(`await highlight(${name});`);
      lines.push(shot);
      if (ring) lines.push(`await clearHighlight(${name});`);
    }
    lines.push(...tsAssertion(plan.step, name));
    return lines;
  }

  if (shots) {
    if (ring) lines.push(`await highlight(${name});`);
    lines.push(shot);
    if (ring) lines.push(`await clearHighlight(${name});`);
  }

  if (plan.action === 'click') {
    lines.push(plan.button ? `await ${name}.click({ button: ${tsQuote(plan.button)} });` : `await ${name}.click();`);
  } else if (plan.action === 'key') {
    lines.push(`await page.keyboard.press(${tsQuote(plan.key ?? '')});`);
  }
  lines.push(...tsAssertion(plan.step, name));
  return lines;
}

function pyStepLines(plan: StepPlan, opts: ExportOptions): string[] {
  const lines: string[] = [stepComment(plan.step, plan.number, '#')];
  const shots = opts.playwrightScreenshots;
  const ring = shots;
  const shot = `page.screenshot(path=shot_prefix + ${pyQuote(screenshotSuffix(plan.number))})`;

  if (plan.action === 'unsupported') {
    lines.push(`# Unsupported action: ${plan.step.action}`);
    return lines;
  }
  if (plan.action === 'nav') {
    lines.push(`page.goto(${pyQuote(plan.value ?? '')})`);
    if (shots) lines.push(shot);
    return lines;
  }

  const name = `step_${String(plan.number).padStart(2, '0')}`;
  lines.push(`${name} = ${pyLocator(plan.step, plan.locator!)}`);

  if (plan.action === 'fill') {
    if (plan.redacted) {
      lines.push(`${name}_value = os.environ.get("STEP_${String(plan.number).padStart(2, '0')}_VALUE", "")`);
      lines.push(`${name}.fill(${name}_value)`);
    } else {
      lines.push(`${name}.fill(${pyQuote(plan.value ?? '')})`);
    }
    if (shots) {
      if (ring) lines.push(`highlight(${name})`);
      lines.push(shot);
      if (ring) lines.push(`clear_highlight(${name})`);
    }
    lines.push(...pyAssertion(plan.step, name));
    return lines;
  }

  if (shots) {
    if (ring) lines.push(`highlight(${name})`);
    lines.push(shot);
    if (ring) lines.push(`clear_highlight(${name})`);
  }

  if (plan.action === 'click') {
    lines.push(plan.button ? `${name}.click(button=${pyQuote(plan.button)})` : `${name}.click()`);
  } else if (plan.action === 'key') {
    lines.push(`page.keyboard.press(${pyQuote(plan.key ?? '')})`);
  }
  lines.push(...pyAssertion(plan.step, name));
  return lines;
}

const TS_LOGIN_HELPER = `async function login(page: Page) {
  // TODO: add your login steps here
}`;

const PY_LOGIN_HELPER = `def login(page):
    # TODO: add your login steps here
    pass`;

function insertAfterGoto(lines: string[], call: string): string[] {
  const index = lines.findIndex((line) => line.includes('page.goto('));
  if (index === -1) return lines;
  return [...lines.slice(0, index + 1), call, ...lines.slice(index + 1)];
}

function buildTs(guide: Guide, plans: StepPlan[], opts: ExportOptions, startUrl: string | null): string {
  const shots = opts.playwrightScreenshots;
  const ring = shots;
  const hasAssertions = plans.some(
    (plan) => plan.step.assertion && plan.action !== 'nav' && plan.action !== 'unsupported',
  );
  const body = plans.flatMap((plan) => tsStepLines(plan, opts));
  if (startUrl && !(plans[0]?.action === 'nav' && plans[0].value === startUrl)) {
    body.unshift(`await page.goto(${tsQuote(startUrl)});`);
  }
  if (shots) {
    body.unshift(
      `const now = new Date();`,
      `const pad = (n: number) => String(n).padStart(2, '0');`,
      `const stamp = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());`,
      `const filePrefix = test.info().file.split(/[\\\\/]/).pop()!.replace(/\\.[^.]+$/, '');`,
      `const shotPrefix = 'screenshots/' + stamp + '_' + filePrefix;`,
    );
  }
  const withLogin = insertAfterGoto(body, '// await login(page);');
  const hasLogin = withLogin.includes('// await login(page);');
  const types = ['Page', ...(ring ? ['Locator'] : [])];
  const imports = `import { test, ${hasAssertions ? 'expect, ' : ''}${types.map((type) => `type ${type}`).join(', ')} } from '@playwright/test';`;
  const parts = [imports];
  if (hasLogin) parts.push(TS_LOGIN_HELPER);
  if (ring) parts.push(TS_HIGHLIGHT_HELPERS);
  parts.push(
    `test(${tsQuote(sanitizeGuideTitle(guide.title))}, async ({ page }) => {\n${withLogin.map((line) => `  ${line}`).join('\n')}\n});`,
  );
  return `${parts.join('\n\n')}\n`;
}

function buildPython(guide: Guide, plans: StepPlan[], opts: ExportOptions, startUrl: string | null): string {
  const shots = opts.playwrightScreenshots;
  const ring = shots;
  const hasAssertions = plans.some(
    (plan) => plan.step.assertion && plan.action !== 'nav' && plan.action !== 'unsupported',
  );
  const needsOs = plans.some((plan) => plan.action === 'fill' && plan.redacted);
  const imports = [`from playwright.sync_api import ${hasAssertions ? 'expect, ' : ''}sync_playwright`];
  if (shots) imports.unshift('from datetime import datetime');
  if (needsOs || shots) imports.unshift('import os');
  const body = plans.flatMap((plan) => pyStepLines(plan, opts));
  if (startUrl && !(plans[0]?.action === 'nav' && plans[0].value === startUrl)) {
    body.unshift(`page.goto(${pyQuote(startUrl)})`);
  }
  if (shots) {
    body.unshift(
      `stamp = datetime.now().strftime("%Y%m%d%H%M%S")`,
      `file_prefix = os.path.splitext(os.path.basename(__file__))[0]`,
      `shot_prefix = "screenshots/" + stamp + "_" + file_prefix`,
    );
  }
  const withLogin = insertAfterGoto(body, '# login(page)');
  const hasLogin = withLogin.includes('# login(page)');
  const parts = [`# ${sanitizeGuideTitle(guide.title)}`, imports.join('\n')];
  if (hasLogin) parts.push(PY_LOGIN_HELPER);
  if (ring) parts.push(PY_HIGHLIGHT_HELPERS);
  parts.push(
    `def run():\n    with sync_playwright() as p:\n        browser = p.chromium.launch()\n        page = browser.new_page()\n${withLogin.map((line) => `        ${line}`).join('\n')}\n        browser.close()\n\n\nif __name__ == "__main__":\n    run()`,
  );
  return `${parts.join('\n\n')}\n`;
}

export function exportGuideAsPlaywright(
  guide: Guide,
  steps: Step[],
  options: ExportOptions | undefined,
  language: PlaywrightLanguage,
): string {
  const opts = options ?? DEFAULT_EXPORT_OPTIONS;
  const numbers = stepNumbers(steps);
  const effective = effectiveSteps(steps);
  const plans = planSteps(effective, numbers);
  const startUrl = firstStepUrl(effective);
  return language === 'ts' ? buildTs(guide, plans, opts, startUrl) : buildPython(guide, plans, opts, startUrl);
}
