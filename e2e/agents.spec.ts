import { test, expect } from "@playwright/test";

/**
 * Agent E2E tests.
 *
 * These tests require:
 * 1. TEST_AUTH_CONFIGURED=true
 * 2. PLAYWRIGHT_STORAGE_STATE pointing to a valid authenticated storage state
 * 3. A user who can access /console/agents
 *
 * Optional:
 * - AGENT_ID to target an existing Agent detail page directly
 */

test.describe("Enterprise Agents (requires auth)", () => {
  async function gotoFirstAgentDetail(page: Parameters<typeof test>[0]["page"]) {
    await page.goto("/console/agents");
    const firstConfigLink = page.getByRole("link", { name: /查看配置/i }).first();
    await expect(firstConfigLink).toBeVisible();
    const href = await firstConfigLink.getAttribute("href");
    expect(href).toBeTruthy();
    await page.goto(href!);
  }

  async function gotoFirstAgentRuns(page: Parameters<typeof test>[0]["page"]) {
    await gotoFirstAgentDetail(page);
    const runsLink = page.getByRole("link", { name: /查看执行记录/i });
    await expect(runsLink).toBeVisible();
    const href = await runsLink.getAttribute("href");
    expect(href).toBeTruthy();
    await page.goto(href!);
  }

  async function gotoFirstAgentReports(page: Parameters<typeof test>[0]["page"]) {
    await gotoFirstAgentDetail(page);
    const reportsLink = page.getByRole("link", { name: /查看报告/i });
    await expect(reportsLink).toBeVisible();
    const href = await reportsLink.getAttribute("href");
    expect(href).toBeTruthy();
    await page.goto(href!);
  }

  async function gotoFirstAgentChat(page: Parameters<typeof test>[0]["page"]) {
    await gotoFirstAgentDetail(page);
    const chatLink = page.getByRole("link", { name: /进入对话/i });
    await expect(chatLink).toBeVisible();
    const href = await chatLink.getAttribute("href");
    expect(href).toBeTruthy();
    await page.goto(href!);
  }

  test.skip(
    () => !process.env.TEST_AUTH_CONFIGURED,
    "Skipped: TEST_AUTH_CONFIGURED not set"
  );

  test("should display the enterprise agent list page", async ({ page }) => {
    await page.goto("/console/agents");

    await expect(
      page.getByRole("heading", { name: /企业 Agent/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /创建 Agent/i })
    ).toBeVisible();
  });

  test("should open the agent detail page and expose mock trigger for managers", async ({
    page,
  }) => {
    const agentId = process.env.AGENT_ID;

    if (agentId) {
      await page.goto(`/console/agents/${agentId}`);
    } else {
      await gotoFirstAgentDetail(page);
    }

    await expect(page).toHaveURL(/\/console\/agents\/.+/);
    await expect(page.getByText(/模板：日报审核 Agent/i)).toBeVisible();

    const mockTriggerButton = page.getByRole("button", { name: /模拟日报事件/i });
    await expect(mockTriggerButton).toBeVisible();
  });

  test("should create an event run and show reports after triggering a mock daily report", async ({
    page,
  }) => {
    let agentId = process.env.AGENT_ID;

    if (agentId) {
      await page.goto(`/console/agents/${agentId}/runs`);
    } else {
      await gotoFirstAgentRuns(page);
      const match = page.url().match(/\/console\/agents\/([^/]+)\/runs/);
      agentId = match?.[1];
      expect(agentId).toBeTruthy();
    }

    await expect(page).toHaveURL(/\/console\/agents\/.+\/runs/);

    const runCards = page.locator("section.rounded-xl");
    const beforeCount = await runCards.count();

    await page.getByRole("link", { name: /返回配置/i }).click();
    await expect(page).toHaveURL(/\/console\/agents\/.+$/);

    await page.getByRole("button", { name: /模拟日报事件/i }).click();

    if (!/\/console\/agents\/.+\/runs/.test(page.url())) {
      await page.goto(`/console/agents/${agentId}/runs`);
    }

    await expect(page).toHaveURL(/\/console\/agents\/.+\/runs/, {
      timeout: 30000,
    });
    await expect(page.getByRole("heading", { level: 1, name: /执行记录/i })).toBeVisible();

    await expect
      .poll(async () => await page.locator("section.rounded-xl").count(), {
        timeout: 10000,
      })
      .toBeGreaterThan(beforeCount);

    await expect(page.getByText(/^event$/).first()).toBeVisible();
    await expect(page.getByText(/报告/i).first()).toBeVisible();
    await expect(page.getByText(/平均分/i).first()).toBeVisible();
    await expect(page.getByText(/高风险数/i).first()).toBeVisible();
    await expect(page.getByText(/审核数量/i).first()).toBeVisible();
    await expect(page.getByText(/做得好的地方/i).first()).toBeVisible();
    await expect(page.getByText(/存在的问题/i).first()).toBeVisible();
    await expect(page.getByText(/风险提醒/i).first()).toBeVisible();
    await expect(page.getByText(/改进建议/i).first()).toBeVisible();
  });

  test("should show structured review cards in agent chat after asking for a review", async ({
    page,
  }) => {
    const agentId = process.env.AGENT_ID;

    if (agentId) {
      await page.goto(`/agents/${agentId}/chat`);
    } else {
      await gotoFirstAgentChat(page);
    }

    await expect(page).toHaveURL(/\/agents\/.+\/chat/);

    await page.getByPlaceholder(/例如：帮我审核一下张三今天的日报/i).fill("帮我审核一下张三今天的日报");
    await page.getByRole("button", { name: /发送/i }).click();

    await expect(page.getByText(/做得好的地方/i).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/存在的问题/i).first()).toBeVisible();
    await expect(page.getByText(/风险提醒/i).first()).toBeVisible();
    await expect(page.getByText(/改进建议/i).first()).toBeVisible();
  });

  test("should show filterable structured reports on the agent reports page", async ({
    page,
  }) => {
    const agentId = process.env.AGENT_ID;

    if (agentId) {
      await page.goto(`/console/agents/${agentId}/reports`);
    } else {
      await gotoFirstAgentReports(page);
    }

    await expect(page).toHaveURL(/\/console\/agents\/.+\/reports/);
    await expect(page.getByRole("heading", { level: 1, name: /报告中心/i })).toBeVisible();
    await expect(page.getByText(/平均分/i).first()).toBeVisible();
    await expect(page.getByText(/高风险数/i).first()).toBeVisible();
    await expect(page.getByText(/审核数量/i).first()).toBeVisible();

    await page.getByRole("button", { name: /^HR$/i }).click();
    await expect(page.getByText(/低分员工/i).first()).toBeVisible();

    await page.getByRole("button", { name: /老板/i }).click();
    await expect(page.getByText(/关键风险/i).first()).toBeVisible();

    await page.getByRole("button", { name: /中层/i }).click();
    await expect(page.getByText(/部门摘要/i).first()).toBeVisible();

    await page.getByRole("button", { name: /全部/i }).click();
    await page.getByPlaceholder(/搜索员工、部门、风险关键词/i).fill("销售部");
    await expect(page.getByText(/销售部/i).first()).toBeVisible();

    await page.getByLabel(/开始日期/i).fill("2026-03-18");
    await page.getByLabel(/结束日期/i).fill("2026-03-18");
    await page.getByPlaceholder(/搜索员工、部门、风险关键词/i).fill("不存在的关键词");
    await expect(page.getByText(/当前筛选条件下还没有报告/i)).toBeVisible();
  });
});
