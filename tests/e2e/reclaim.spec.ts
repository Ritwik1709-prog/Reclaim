import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

const RUN_ID = Date.now();
const USER_A = {
  fullName: 'Alice LostOwner',
  email: `alice.${RUN_ID}@atria.edu`,
  password: 'Password123'
};
const USER_B = {
  fullName: 'Bob Finder',
  email: `bob.${RUN_ID}@atria.edu`,
  password: 'Password123'
};
const USER_C = {
  fullName: 'Charlie Intruder',
  email: `charlie.${RUN_ID}@atria.edu`,
  password: 'Password123'
};

test.describe('RECLAIM End-to-End Recovery & Security Workflow', () => {
  test('full lost -> found -> match -> verification -> approval -> handover -> persisted history + accessibility & responsiveness', async ({
    browser
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const contextC = await browser.newContext();

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const pageC = await contextC.newPage();

    // 1. Accessibility & Responsive check on Landing and Explore pages
    await pageA.goto('/');
    await expect(
      pageA.getByRole('heading', { name: /reclaim what.s yours/i })
    ).toBeVisible();

    const axeResults = await new AxeBuilder({ page: pageA }).analyze();
    expect(axeResults.violations).toEqual([]);

    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await pageA.setViewportSize({ width, height: 800 });
      const hasOverflow = await pageA.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflow).toBe(false);
    }
    await pageA.setViewportSize({ width: 1280, height: 800 });

    // 2. Register User A (Lost Owner)
    await pageA.goto('/register');
    await pageA.getByLabel(/full name/i).fill(USER_A.fullName);
    await pageA.getByLabel(/student official college email/i).fill(USER_A.email);
    await pageA.getByLabel(/phone \/ whatsapp number/i).fill('+919876543210');
    await pageA.getByLabel(/^new password/i).fill(USER_A.password);
    await pageA.getByLabel(/^confirm password/i).fill(USER_A.password);
    await pageA.getByRole('button', { name: /create account/i }).click();
    await expect(pageA).toHaveURL(/\/dashboard/);

    // 3. Register User B (Finder)
    await pageB.goto('/register');
    await pageB.getByLabel(/full name/i).fill(USER_B.fullName);
    await pageB.getByLabel(/student official college email/i).fill(USER_B.email);
    await pageB.getByLabel(/phone \/ whatsapp number/i).fill('+919876543211');
    await pageB.getByLabel(/^new password/i).fill(USER_B.password);
    await pageB.getByLabel(/^confirm password/i).fill(USER_B.password);
    await pageB.getByRole('button', { name: /create account/i }).click();
    await expect(pageB).toHaveURL(/\/dashboard/);

    // 4. Register User C (Unrelated Intruder)
    await pageC.goto('/register');
    await pageC.getByLabel(/full name/i).fill(USER_C.fullName);
    await pageC.getByLabel(/student official college email/i).fill(USER_C.email);
    await pageC.getByLabel(/phone \/ whatsapp number/i).fill('+919876543212');
    await pageC.getByLabel(/^new password/i).fill(USER_C.password);
    await pageC.getByLabel(/^confirm password/i).fill(USER_C.password);
    await pageC.getByRole('button', { name: /create account/i }).click();
    await expect(pageC).toHaveURL(/\/dashboard/);

    // 5. User A submits a Lost Sony WH-1000XM5 Headphones report
    await pageA.goto('/reports/lost/new');
    await pageA.getByLabel(/item title/i).fill('Sony WH-1000XM5 Wireless Headphones');
    await pageA
      .getByLabel(/public description/i)
      .fill('Matte black Sony over-ear wireless noise cancelling headphones in charcoal fabric case.');
    await pageA.getByLabel(/primary colour/i).fill('black');
    await pageA.getByLabel(/brand/i).fill('Sony');
    await pageA.getByLabel(/model/i).fill('WH-1000XM5');
    await pageA.getByLabel(/specific spot/i).fill('Floor 2 silent reading desk 14');
    await pageA.getByRole('button', { name: /submit report/i }).click();
    await expect(pageA).toHaveURL(/\/reports\/[a-f0-9]+$/);
    const lostUrl = pageA.url();

    // Verify User A can edit their eligible lost report
    await pageA.getByRole('link', { name: /edit report/i }).click();
    await pageA.getByLabel(/specific spot/i).fill('Floor 2 silent reading desk 14 near window');
    await pageA.getByRole('button', { name: /save changes/i }).click();
    await expect(pageA).toHaveURL(lostUrl);

    // 6. User B submits a Found Sony Headphones report with required item photo & verification question
    await pageB.goto('/reports/found/new');
    await pageB.getByLabel(/item title/i).fill('Black Sony Noise Cancelling Headphones in Case');
    await pageB
      .getByLabel(/public description/i)
      .fill('Found matte black Sony over-ear wireless headphones in dark grey zip case.');
    await pageB.getByLabel(/primary colour/i).fill('black');
    await pageB.getByLabel(/brand/i).fill('Sony');
    await pageB.getByLabel(/model/i).fill('WH-1000XM5');
    await pageB.getByLabel(/specific spot/i).fill('Level 2 study tables');
    await pageB.getByLabel(/current custody location/i).fill('Main Library Circulation Desk');
    await pageB.locator('input[type="file"]').first().setInputFiles({
      name: 'found-headphones.png',
      mimeType: 'image/png',
      buffer: VALID_PNG
    });
    await expect(pageB.getByRole('button', { name: /remove/i }).first()).toBeVisible();
    await pageB
      .getByLabel(/confidential identifying notes/i)
      .fill('Silver spacecraft sticker inside mesh pocket.');
    await pageB
      .getByLabel(/question shown to claimant/i)
      .fill('What sticker is inside the carrying case mesh pocket?');
    await pageB.getByLabel(/expected answer/i).fill('Spacecraft');
    await pageB.getByRole('button', { name: /submit report/i }).click();
    await expect(pageB).toHaveURL(/\/reports\/[a-f0-9]+$/);
    const foundReportUrl = pageB.url();
    const foundReportId = foundReportUrl.split('/').pop()!;

    // 7. User A opens Matches and views the genuine ranked match breakdown
    await pageA.goto('/matches');
    await expect(pageA.getByText(/Sony WH-1000XM5 Wireless Headphones/i)).toBeVisible();
    await pageA.getByRole('link', { name: /inspect breakdown/i }).first().click();
    await expect(pageA.getByText(/explainable match breakdown/i)).toBeVisible();
    await expect(pageA.getByText(/strong match/i)).toBeVisible();
    const matchUrl = pageA.url();

    // 8. Unrelated User C attempts unauthorized access to User A's match and Admin route
    await pageC.goto(matchUrl);
    await expect(pageC.getByText(/not authorized/i)).toBeVisible();
    await pageC.goto('/admin');
    await expect(pageC).toHaveURL(/\/unauthorized/);

    // 9. User C submits incorrect ownership evidence on User B's found report
    await pageC.goto(foundReportUrl);
    await expect(pageC.getByText(/Spacecraft/)).toHaveCount(0); // Secret never leaked!
    await pageC.getByRole('link', { name: /submit ownership claim/i }).click();
    await pageC.getByLabel(/question 1/i).fill('Butterfly');
    await pageC
      .getByLabel(/describe unique proof of ownership/i)
      .fill('Guessing butterfly sticker inside case.');
    await pageC.getByRole('button', { name: /submit claim for review/i }).click();
    await expect(pageC).toHaveURL(/\/claims$/);

    // 10. User B sees flagged mismatch on User C's claim and rejects it
    await pageB.goto('/claims/incoming');
    await expect(pageB.getByText(/0\/1 matched/i)).toBeVisible();
    await pageB.getByRole('button', { name: /reject/i }).click();
    await pageB.getByLabel(/review note/i).fill('Verification prompt answer failed.');
    await pageB.getByRole('button', { name: /confirm rejected/i }).click();
    await expect(pageB.getByText(/rejected/i).first()).toBeVisible();

    // 11. User A submits correct ownership evidence -> all prompts verify & claim auto-approves
    await pageA.goto(`/claims/new/${foundReportId}`);
    await pageA.getByLabel(/question 1/i).fill('Spacecraft');
    await pageA
      .getByLabel(/describe unique proof of ownership/i)
      .fill('Silver spacecraft sticker inside mesh pocket and green velcro tie.');
    await pageA.getByRole('button', { name: /submit claim for review/i }).click();
    await expect(pageA).toHaveURL(/\/claims$/);
    await expect(pageA.getByText(/approved/i).first()).toBeVisible();

    // 12. User B verifies auto-approved incoming claim (1/1 matched)
    await pageB.goto('/claims/incoming');
    await expect(pageB.getByText(/1\/1 matched/i)).toBeVisible();
    await expect(pageB.getByText(/approved/i).first()).toBeVisible();

    // 13. User A opens Recovery & Handover to get single-use confirmation code & WhatsApp meetup box
    await pageA.goto('/recovery');
    await expect(pageA.getByText(/coordinate meetup/i)).toBeVisible();
    await expect(pageA.getByText('+919876543211')).toBeVisible();
    await expect(pageA.getByRole('link', { name: /message on whatsapp/i })).toBeVisible();
    const codeLocator = pageA.getByTestId('recovery-confirmation-code');
    await expect(codeLocator).toBeVisible();
    const confirmationCode = (await codeLocator.textContent())!.trim();

    // 14. User B sees claimant contact & enters confirmation code on Recovery & Handover page
    await pageB.goto('/recovery');
    await expect(pageB.getByText('+919876543210')).toBeVisible();
    await pageB.getByLabel(/enter claimant’s confirmation code/i).fill(confirmationCode);
    await pageB.getByRole('button', { name: /confirm handover/i }).click();
    await expect(pageB.getByText(/handover confirmed/i)).toBeVisible();

    // 15. Verify Notifications, Refresh persistence, and Recovery History
    await pageA.goto('/notifications');
    await expect(pageA.getByText(/item recovery completed/i)).toBeVisible();

    await pageA.goto('/recovery/history');
    await pageA.reload();
    await expect(
      pageA.getByText(/Black Sony Noise Cancelling Headphones in Case/i)
    ).toBeVisible();
    await expect(pageA.getByText(/completed/i).first()).toBeVisible();

    await contextA.close();
    await contextB.close();
    await contextC.close();
  });
});
