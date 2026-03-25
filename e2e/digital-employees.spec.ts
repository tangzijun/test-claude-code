import { expect, test, type Page } from "@playwright/test";

test.describe("Digital Employees (requires auth)", () => {
  test.skip(
    () => !process.env.TEST_AUTH_CONFIGURED,
    "Skipped: TEST_AUTH_CONFIGURED not set"
  );

  async function gotoFirstDigitalEmployeeDetail(page: Page) {
    await page.goto("/console/digital-employees");
    const firstDetailLink = page.getByRole("link", { name: /查看详情/i }).first();

    if ((await firstDetailLink.count()) === 0) {
      return null;
    }

    const href = await firstDetailLink.getAttribute("href");
    expect(href).toBeTruthy();
    await page.goto(href!);
    return href!;
  }

  async function getOrCreateManagedDigitalEmployee(page: Page) {
    await page.goto("/console/digital-employees");

    const createLink = page.getByRole("link", { name: /创建数字员工/i });
    if ((await createLink.count()) > 0) {
      const employeeName = `E2E数字员工-${Date.now()}`;
      await createLink.click();
      await expect(page).toHaveURL(/\/console\/digital-employees\/new/);
      await page.getByPlaceholder(/例如：销售洞察助理/i).fill(employeeName);
      await page.getByRole("button", { name: /创建数字员工/i }).click();
      await expect(page).toHaveURL(/\/console\/digital-employees\/[^/]+$/);
      const match = page.url().match(/\/console\/digital-employees\/([^/]+)$/);
      expect(match?.[1]).toBeTruthy();
      return {
        employeeId: match![1],
        employeeName,
      };
    }

    const href = await gotoFirstDigitalEmployeeDetail(page);
    test.skip(!href, "Needs a visible digital employee");

    await expect(page.getByText(/当前查看者是否管理员：/i)).toBeVisible();
    const isAdmin = await page.getByText(/当前查看者是否管理员：是/i).count();
    test.skip(isAdmin === 0, "Needs a managed digital employee for task governance");

    const match = page.url().match(/\/console\/digital-employees\/([^/]+)$/);
    expect(match?.[1]).toBeTruthy();

    return {
      employeeId: match![1],
      employeeName: await page.getByRole("heading", { level: 1 }).innerText(),
    };
  }

  test("should create a task from chat and surface it in tasks and runs", async ({
    page,
  }) => {
    let employeeId = process.env.DIGITAL_EMPLOYEE_ID;

    if (employeeId) {
      await page.goto(`/console/digital-employees/${employeeId}`);
    } else {
      const managedEmployee = await getOrCreateManagedDigitalEmployee(page);
      employeeId = managedEmployee.employeeId;
    }

    const taskMessage = `每天晚上12点给老板发团队洞察报告 E2E-${Date.now()}`;

    await page.getByRole("link", { name: /进入对话/i }).click();
    await expect(page).toHaveURL(new RegExp(`/digital-employees/${employeeId}/chat`));

    await page
      .getByPlaceholder(/例如：每天晚上12点给老板发团队洞察报告/i)
      .fill(taskMessage);
    await page.getByRole("button", { name: /发送/i }).click();

    await expect(page.getByText(/长期任务已创建/i)).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(taskMessage)).toBeVisible();
    await expect(page.getByText(/调度/i)).toBeVisible();
    await expect(page.getByText(/发送对象/i)).toBeVisible();

    await page.goto(`/console/digital-employees/${employeeId}/tasks`);
    await expect(page.getByRole("heading", { level: 1, name: /长期任务/i })).toBeVisible();
    await expect(page.getByText(/下次执行/i).first()).toBeVisible();
    await expect(page.getByText(/当前视图：全部任务/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /^Active$/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?view=active`)
    );
    await expect(page.getByText(/当前视图：Active/i).first()).toBeVisible({
      timeout: 30000,
    });
    const taskCard = page
      .locator("div.rounded-xl.border.bg-white.p-5")
      .filter({ hasText: taskMessage })
      .first();
    await expect(taskCard).toBeVisible({ timeout: 30000 });
    await expect(taskCard.getByText(/scheduled_insight_report/i)).toBeVisible();
    await expect(taskCard.getByText(/^active$/i)).toBeVisible();
    const relatedRunsHref = await taskCard
      .getByRole("link", { name: /查看相关运行/i })
      .getAttribute("href");
    const latestRunHref = await taskCard
      .getByRole("link", { name: /查看(最近|失败)运行/i })
      .getAttribute("href");
    expect(relatedRunsHref).toMatch(
      new RegExp(`/console/digital-employees/${employeeId}/runs\\?taskId=`)
    );
    expect(latestRunHref).toMatch(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?taskId=.*focusRun=`
      )
    );
    const focusedTaskId = relatedRunsHref?.match(/taskId=([^&]+)/)?.[1] ?? null;
    expect(focusedTaskId).toBeTruthy();
    await taskCard.getByRole("link", { name: /查看(最近|失败)运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?taskId=.*focusRun=`
      )
    );
    await expect(page.getByText(/已聚焦来源运行 · /i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.goto(`/console/digital-employees/${employeeId}/tasks?view=active`);
    await expect(taskCard).toBeVisible({ timeout: 30000 });
    await taskCard.getByRole("link", { name: /查看相关运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs\\?taskId=`)
    );
    await expect(page.getByText(/正在查看任务相关运行 · /i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByRole("link", { name: /返回任务列表/i }).first()).toHaveAttribute(
      "href",
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?focusTask=`)
    );
    await expect(page.getByText(/附加筛选：task=/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("link", { name: /返回任务列表/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?focusTask=`)
    );
    await expect(page.getByText(/已聚焦来源任务 · /i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.goto(
      `/console/digital-employees/${employeeId}/tasks?view=archived&focusTask=${focusedTaskId}`
    );
    await expect(page.getByText(/已聚焦来源任务 · /i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByRole("link", { name: /切换到 Active 视图/i }).first()).toHaveAttribute(
      "href",
      `/console/digital-employees/${employeeId}/tasks?view=active&focusTask=${focusedTaskId}`
    );
    await page.goto(relatedRunsHref);
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(`/console/digital-employees/${employeeId}/tasks?view=active`);
    await expect(taskCard).toBeVisible({ timeout: 30000 });

    await taskCard.getByRole("button", { name: /暂停/i }).click();
    await expect(taskCard.getByText(/^paused$/i)).toBeVisible({ timeout: 30000 });

    await taskCard.getByRole("button", { name: /恢复/i }).click();
    await expect(taskCard.getByText(/^active$/i)).toBeVisible({ timeout: 30000 });

    await taskCard.getByRole("button", { name: /归档/i }).click();
    await expect(taskCard.getByText(/^archived$/i)).toBeVisible({ timeout: 30000 });

    await page.getByRole("button", { name: /^需关注$/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?view=attention`)
    );
    await expect(page.getByText(/当前视图：需关注/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /^Blocked 0$|^Blocked 1$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/tasks\\?view=attention&attentionKind=blocked`
      )
    );
    await expect(page.getByText(/当前视图：需关注 · Blocked/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/需关注 · Blocked/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/当前没有 Blocked 任务|当前筛选条件下没有匹配的长期任务/i)).toBeVisible();
    await page.getByRole("button", { name: /查看全部任务/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks$`)
    );
    await expect(page.getByText(/当前视图：全部任务/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.getByRole("button", { name: /^Archived$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?view=archived`)
    );
    await expect(page.getByText(/当前视图：Archived/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(taskCard).toBeVisible({ timeout: 30000 });
    await taskCard.getByRole("button", { name: /恢复/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks\\?view=archived`)
    );
    await expect(page.getByText(/当前没有 Archived 任务|当前视图：Archived/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部任务/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/tasks$`)
    );
    await expect(taskCard).toBeVisible({ timeout: 30000 });

    await page.goto(
      `/console/digital-employees/${employeeId}/tasks?view=attention&attentionKind=blocked`
    );
    await expect(page.getByText(/当前视图：需关注 · Blocked/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/当前没有 Blocked 任务|需关注/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.goto(
      `/console/digital-employees/${employeeId}/tasks?view=attention&attentionKind=failed`
    );
    await expect(page.getByText(/当前视图：需关注 · 执行失败/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/当前没有执行失败任务|需关注/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.goto(`/console/digital-employees/${employeeId}/runs`);
    await expect(page.getByRole("heading", { level: 1, name: /运行记录/i })).toBeVisible();
    await page.getByRole("button", { name: /^治理动作$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs\\?view=governance`)
    );
    await expect(page.getByText(/当前视图：治理动作/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/task_create_or_update/i).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/已创建/i).first()).toBeVisible();
    await expect(page.getByText(/长期任务已创建/i).first()).toBeVisible();
    await expect(page.getByText(/审计事件/i).first()).toBeVisible();
    await expect(page.getByText(/已生成结构化草稿|已创建长期任务/i).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /查看记忆/i }).first()).toBeVisible();
    await page.getByRole("link", { name: /查看记忆/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=`
      )
    );
    await expect(page.getByText(/已聚焦来源记忆/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/来源运行写入/i).first()).toBeVisible({
      timeout: 30000,
    });
    const focusedMemorySourceRunLink = page
      .getByRole("link", { name: /查看来源运行/i })
      .first();
    await expect(focusedMemorySourceRunLink).toBeVisible();
    await expect(focusedMemorySourceRunLink).toHaveAttribute(
      "href",
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?focusRun=.*&focusMemory=`
      )
    );
    await expect(page.getByRole("link", { name: /清除聚焦/i }).first()).toBeVisible();
    await page.getByRole("link", { name: /清除聚焦/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation$`
      )
    );

    await page.goto(`/console/digital-employees/${employeeId}/memories`);
    await expect(page.getByRole("heading", { level: 1, name: /长期记忆/i })).toBeVisible();
    await page.getByRole("button", { name: /观察类/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/memories\\?view=observations`)
    );
    await expect(page.getByText(/当前视图：观察类/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/观察记忆/i).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/运行时推荐/i).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /来源运行/i }).first()).toBeVisible();
    await page.getByRole("link", { name: /来源运行/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?focusRun=.*&focusMemory=`
      )
    );
    await expect(page.getByText(/已聚焦来源运行/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByRole("link", { name: /清除聚焦/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /^治理动作$/i }).click();
    await page.getByRole("button", { name: /记忆治理/i }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?view=governance&focusRun=.*&focusMemory=.*&governanceKind=memory`
      )
    );
    await expect(
      page.getByText(/这条运行不属于当前记忆治理视图，已临时保留在列表顶部。/i)
    ).toBeVisible({
      timeout: 30000,
    });
    await expect(
      page.getByRole("link", { name: /切换到记忆治理视图/i }).first()
    ).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("link", { name: /切换到记忆治理视图/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?view=governance&focusRun=.*&focusMemory=.*&governanceKind=memory`
      )
    );
    await page.getByRole("link", { name: /清除聚焦/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );
    await expect(page.getByText(/已聚焦来源运行/i)).toHaveCount(0);
    await expect(page.getByText(/当前视图：全部运行/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.selectOption('select:has(option[value="已理解"])', "已理解");
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?truthState=%E5%B7%B2%E7%90%86%E8%A7%A3`
      )
    );
    await expect(page.getByText(/附加筛选：truth state=已理解/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/当前筛选条件下没有匹配的运行记录/i)).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page.getByText(/当前视图：全部运行/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.selectOption('select:has(option[value="none"])', "none");
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?draftType=none`
      )
    );
    await expect(page.getByText(/附加筛选：draft=无 draft/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.selectOption('select:has(option[value="event_run"])', "event_run");
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?triggerType=event_run`
      )
    );
    await expect(page.getByText(/附加筛选：trigger=event_run/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(
      `/console/digital-employees/${employeeId}/runs?view=attention&attentionKind=failed`
    );
    await expect(page.getByText(/当前视图：需关注 · 执行失败/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/当前没有需关注运行/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(
      `/console/digital-employees/${employeeId}/runs?view=governance&governanceKind=memory`
    );
    await expect(page.getByText(/当前视图：治理动作 · 记忆治理/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/已恢复长期记忆有效状态|已写入长期记忆/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(`/console/digital-employees/${employeeId}/runs?view=recent`);
    await expect(page.getByText(/当前视图：最近 24 小时/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/治理动作|系统运行|需关注/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(
      `/console/digital-employees/${employeeId}/runs?truthState=%E6%9C%AA%E5%AE%8C%E6%88%90&draftType=none&triggerType=event_run`
    );
    await expect(page.getByText(/当前筛选条件下没有匹配的运行记录|当前没有匹配的运行记录/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /查看全部运行/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(
      `/console/digital-employees/${employeeId}/runs?focusRun=run_revisit&focusMemory=memory_revisit&focusMemoryView=runtime_recommendation`
    );
    const returnMemoryLink = page.getByRole("link", { name: /返回运行时推荐记忆/i }).first();
    await expect(returnMemoryLink).toHaveAttribute(
      "href",
      new RegExp(
        `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=memory_revisit`
      )
    );
    await expect(page.getByText(/来源运行不存在或当前不可见/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("link", { name: /清除聚焦/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );

    await page.goto(`/console/digital-employees/${employeeId}`);
    await expect(page.getByRole("heading", { level: 2, name: /最近记忆/i })).toBeVisible();
    await expect(page.getByText(taskMessage).first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("link", { name: /^查看记忆$/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=`
      )
    );
    const runtimeFocusedMemoryId =
      new URL(page.url()).searchParams.get("focusMemory");
    await expect(page.getByText(/已聚焦来源记忆/i).first()).toBeVisible({
      timeout: 30000,
    });
    if (runtimeFocusedMemoryId) {
      await page.goto(
        `/console/digital-employees/${employeeId}/memories?view=manual_governance&focusMemory=${runtimeFocusedMemoryId}`
      );
      await expect(
        page.getByRole("link", { name: /切换到运行时推荐视图/i }).first()
      ).toBeVisible({
        timeout: 30000,
      });
      await page
        .getByRole("link", { name: /切换到运行时推荐视图/i })
        .first()
        .click();
      await expect(page).toHaveURL(
        new RegExp(
          `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=${runtimeFocusedMemoryId}`
        )
      );
    }
    await page.goto(`/console/digital-employees/${employeeId}`);
    await page.getByRole("link", { name: /来源运行/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/runs\\?focusRun=.*&focusMemory=`
      )
    );
    await expect(page.getByText(/已聚焦来源运行/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.goto(`/console/digital-employees/${employeeId}`);
    await expect(page.getByRole("link", { name: /查看全部记忆/i })).toBeVisible();
    await page.getByRole("link", { name: /查看全部记忆/i }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=`
      )
    );
    await expect(page.getByText(/已聚焦来源记忆/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/来源运行写入/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /全部记忆/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/memories$`)
    );
    await expect(page.getByText(/当前视图：全部记忆/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.goto(
      `/console/digital-employees/${employeeId}/memories?view=manual_governance`
    );
    await expect(page.getByText(/当前视图：页面治理/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/页面治理|运行时推荐/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("button", { name: /全部记忆/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/memories$`)
    );
    await expect(page.getByText(/当前视图：全部记忆/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.goto(`/console/digital-employees/${employeeId}/memories?view=recent`);
    await expect(page.getByText(/当前视图：最近 24 小时/i).first()).toBeVisible({
      timeout: 30000,
    });

    await page.goto(
      `/console/digital-employees/${employeeId}/memories?view=manual_governance&focusMemory=missing_memory`
    );
    await expect(page.getByText(/来源记忆不存在或当前不可见/i).first()).toBeVisible({
      timeout: 30000,
    });
    await page.getByRole("link", { name: /清除聚焦/i }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/memories\\?view=manual_governance$`)
    );
    await expect(page.getByText(/当前视图：页面治理/i).first()).toBeVisible({
      timeout: 30000,
    });

    const firstMemoryCard = page
      .locator("div.rounded-lg.border.bg-slate-50.p-4")
      .filter({ hasText: taskMessage })
      .first();
    const invalidateButton = firstMemoryCard.getByRole("button", {
      name: /标记失效/i,
    });
    if ((await invalidateButton.count()) > 0) {
      await invalidateButton.click();
      await expect(page).toHaveURL(
        new RegExp(
          `/console/digital-employees/${employeeId}/memories\\?view=invalidated&focusMemory=`
        )
      );
      await expect(page.getByText(/已聚焦.*记忆/i).first()).toBeVisible({
        timeout: 30000,
      });
      await expect(page.getByText(/不再参与注入/i).first()).toBeVisible({
        timeout: 30000,
      });
      await expect(page.getByText(/失效时间：/i).first()).toBeVisible({
        timeout: 30000,
      });

      await page.goto(`/console/digital-employees/${employeeId}`);
      await expect(page.getByRole("heading", { level: 2, name: /最近记忆/i })).toBeVisible();
      await expect(page.getByText(taskMessage)).toHaveCount(0);

      await page.goto(`/console/digital-employees/${employeeId}/memories?view=invalidated`);
      await expect(page.getByText(/当前视图：已失效/i).first()).toBeVisible({
        timeout: 30000,
      });
      await page.getByRole("button", { name: /全部记忆/i }).click();
      await expect(page).toHaveURL(
        new RegExp(`/console/digital-employees/${employeeId}/memories$`)
      );
      await expect(page.getByText(/当前视图：全部记忆/i).first()).toBeVisible({
        timeout: 30000,
      });
      await page.goto(`/console/digital-employees/${employeeId}/memories?view=invalidated`);
      await expect(page.getByText(/当前视图：已失效/i).first()).toBeVisible({
        timeout: 30000,
      });
      const reactivatedMemoryCard = page
        .locator("div.rounded-xl.border.bg-white.p-5")
        .filter({ hasText: taskMessage })
        .first();
      await reactivatedMemoryCard.getByRole("button", { name: /恢复有效/i }).click();
      await expect(page).toHaveURL(
        new RegExp(
          `/console/digital-employees/${employeeId}/memories\\?view=runtime_recommendation&focusMemory=`
        )
      );
      await expect(page.getByText(/已聚焦.*记忆/i).first()).toBeVisible({
        timeout: 30000,
      });

      await page.goto(`/console/digital-employees/${employeeId}/runs`);
      await page.getByRole("button", { name: /^治理动作$/i }).first().click();
      await expect(page).toHaveURL(
        new RegExp(`/console/digital-employees/${employeeId}/runs\\?view=governance`)
      );
      await page.getByRole("button", { name: /查看记忆治理分组/i }).click();
      await expect(page).toHaveURL(
        new RegExp(
          `/console/digital-employees/${employeeId}/runs\\?view=governance&governanceKind=memory`
        )
      );
      await page.getByRole("button", { name: /^记忆治理$/i }).click();
      await expect(page).toHaveURL(
        new RegExp(
          `/console/digital-employees/${employeeId}/runs\\?view=governance&governanceKind=memory`
        )
      );
      await expect(page.getByText(/已恢复长期记忆有效状态/i).first()).toBeVisible({
        timeout: 30000,
      });
      await expect(page.getByRole("link", { name: /查看记忆/i }).first()).toBeVisible({
        timeout: 30000,
      });
      await page.getByRole("button", { name: /^总运行数$/i }).first().click();
      await expect(page).toHaveURL(
        new RegExp(`/console/digital-employees/${employeeId}/runs$`)
      );
    }
  });

  test("should update an existing task schedule from chat", async ({ page }) => {
    let employeeId = process.env.DIGITAL_EMPLOYEE_ID;

    if (employeeId) {
      await page.goto(`/console/digital-employees/${employeeId}`);
    } else {
      const managedEmployee = await getOrCreateManagedDigitalEmployee(page);
      employeeId = managedEmployee.employeeId;
    }

    const taskMessage = `每天晚上12点给老板发团队洞察报告 UPDATE-${Date.now()}`;

    await page.getByRole("link", { name: /进入对话/i }).click();
    await expect(page).toHaveURL(new RegExp(`/digital-employees/${employeeId}/chat`));

    await page
      .getByPlaceholder(/例如：每天晚上12点给老板发团队洞察报告/i)
      .fill(taskMessage);
    await page.getByRole("button", { name: /发送/i }).click();
    await expect(page.getByText(/长期任务已创建/i)).toBeVisible({ timeout: 30000 });

    await page
      .getByPlaceholder(/例如：每天晚上12点给老板发团队洞察报告/i)
      .fill("把那个每天12点的任务改成11点");
    await page.getByRole("button", { name: /发送/i }).click();

    await expect(page.getByText(/长期任务已更新/i)).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/新调度/i)).toBeVisible();
    await expect(page.getByText(/daily@11:00/i)).toBeVisible();

    await page.goto(`/console/digital-employees/${employeeId}/tasks`);
    await expect(page.getByRole("heading", { level: 1, name: /长期任务/i })).toBeVisible();
    const taskCard = page
      .locator("div.rounded-xl.border.bg-white.p-5")
      .filter({ hasText: taskMessage })
      .first();
    await expect(taskCard).toBeVisible({ timeout: 30000 });
    await expect(taskCard.getByText(/daily@11:00/i)).toBeVisible();
    await expect(
      taskCard.getByRole("heading", {
        level: 2,
        name: /每天晚上11点.*改成11点执行|每天12点.*改成11点执行|改成11点执行/i,
      })
    ).toBeVisible();
    await expect(taskCard.getByText(/下次执行/i)).toBeVisible();
    await expect(taskCard.getByText(/^未安排$/i)).toHaveCount(0);

    await page.goto(`/console/digital-employees/${employeeId}/runs`);
    await expect(page.getByRole("heading", { level: 1, name: /运行记录/i })).toBeVisible();
    await page.getByRole("button", { name: /^治理动作$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs\\?view=governance`)
    );
    await expect(page.getByText(/长期任务已更新/i).first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/已更新长期任务/i).first()).toBeVisible();
    await expect(page.getByText(/已改为：daily@11:00/i).first()).toBeVisible();
  });

  test("should edit a task schedule directly from the task page", async ({ page }) => {
    let employeeId = process.env.DIGITAL_EMPLOYEE_ID;

    if (employeeId) {
      await page.goto(`/console/digital-employees/${employeeId}`);
    } else {
      const managedEmployee = await getOrCreateManagedDigitalEmployee(page);
      employeeId = managedEmployee.employeeId;
    }

    const taskMessage = `每天晚上12点给老板发团队洞察报告 EDIT-${Date.now()}`;

    await page.getByRole("link", { name: /进入对话/i }).click();
    await expect(page).toHaveURL(new RegExp(`/digital-employees/${employeeId}/chat`));

    await page
      .getByPlaceholder(/例如：每天晚上12点给老板发团队洞察报告/i)
      .fill(taskMessage);
    await page.getByRole("button", { name: /发送/i }).click();
    await expect(page.getByText(/长期任务已创建/i)).toBeVisible({ timeout: 30000 });

    await page.goto(`/console/digital-employees/${employeeId}/tasks`);
    const taskCard = page
      .locator("div.rounded-xl.border.bg-white.p-5")
      .filter({ hasText: taskMessage })
      .first();
    await expect(taskCard).toBeVisible({ timeout: 30000 });

    await taskCard.getByRole("button", { name: /编辑调度/i }).click();
    await taskCard.getByPlaceholder(/daily@11:00/i).fill("daily@09:00");
    await taskCard.getByRole("button", { name: /保存调度/i }).click();

    await expect(taskCard.getByText(/daily@09:00/i)).toBeVisible({ timeout: 30000 });
    await taskCard.getByRole("button", { name: /立即执行/i }).click();
    await expect(taskCard.getByText(/已完成/i).first()).toBeVisible({ timeout: 30000 });

    await page.goto(`/console/digital-employees/${employeeId}/runs`);
    await expect(page.getByRole("heading", { level: 1, name: /运行记录/i })).toBeVisible();
    await page.getByRole("button", { name: /^治理动作$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs\\?view=governance`)
    );
    await expect(page.getByText(/task_create_or_update/i).first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: /^全部运行$/i }).click();
    await expect(page).toHaveURL(
      new RegExp(`/console/digital-employees/${employeeId}/runs$`)
    );
    await expect(page.getByText(/长期任务已手动执行/i).first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText(/手动执行/i).first()).toBeVisible({ timeout: 30000 });
  });
});
