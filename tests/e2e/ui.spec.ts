import { expect, test } from '@playwright/test';
import { createLangServer } from '../../src/ui/server.ts';

test('lang playground renders editor and evaluate button', async ({ page }) => {
  const server = createLangServer();
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Invalid port');
    }
    await page.goto(`http://127.0.0.1:${addr.port}/`);
    await expect(page.locator('#code-editor')).toBeVisible();
    await expect(page.locator('#eval-btn')).toBeVisible();
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
});
