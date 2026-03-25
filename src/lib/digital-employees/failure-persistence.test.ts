import { describe, expect, it, mock } from "bun:test";
import { DigitalEmployeeError } from "@/lib/digital-employees/errors";
import {
  persistDigitalEmployeeFailureArtifacts,
  persistDigitalEmployeeFailureArtifactsOrThrow,
} from "@/lib/digital-employees/failure-persistence";

describe("digital employee failure persistence", () => {
  it("persists failed run artifacts in a best-effort transaction", async () => {
    const valuesCalls: unknown[] = [];
    const tx = {
      insert: mock(() => ({
        values: mock((payload: unknown) => {
          valuesCalls.push(payload);
          return Promise.resolve();
        }),
      })),
    };
    const dbClient = {
      transaction: mock(async (callback: (tx: typeof tx) => Promise<void>) => {
        await callback(tx);
      }),
    };
    const logger = mock(() => {});

    const persisted = await persistDigitalEmployeeFailureArtifacts({
      logContext: "chat execution failure for employee_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
      logger,
    });

    expect(persisted).toBe(true);
    expect(dbClient.transaction).toHaveBeenCalledTimes(1);
    expect(tx.insert).toHaveBeenCalledTimes(2);
    expect(valuesCalls).toEqual([
      {
        id: "run_1",
        employeeId: "employee_1",
      },
      [{ id: "audit_1", runId: "run_1" }],
    ]);
    expect(logger).toHaveBeenCalledTimes(0);
  });

  it("logs and swallows secondary persistence failures", async () => {
    const dbClient = {
      transaction: mock(async () => {
        throw new Error("insert failed");
      }),
    };
    const logger = mock(() => {});

    const persisted = await persistDigitalEmployeeFailureArtifacts({
      logContext: "manual execution failure for task_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
      logger,
    });

    expect(persisted).toBe(false);
    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe(
      "[digital-employees] failed to persist manual execution failure for task_1:"
    );
    expect(logger.mock.calls[0]?.[1]).toEqual({
      employeeId: "employee_1",
      runId: "run_1",
    });
    expect(logger.mock.calls[0]?.[2]).toBeInstanceOf(Error);
  });

  it("persists multiple failed run artifacts in one transaction", async () => {
    const valuesCalls: unknown[] = [];
    const tx = {
      insert: mock(() => ({
        values: mock((payload: unknown) => {
          valuesCalls.push(payload);
          return Promise.resolve();
        }),
      })),
    };
    const dbClient = {
      transaction: mock(async (callback: (tx: typeof tx) => Promise<void>) => {
        await callback(tx);
      }),
    };

    const persisted = await persistDigitalEmployeeFailureArtifacts({
      logContext: "detail governance failure for employee_1",
      artifacts: [
        {
          run: {
            id: "run_1",
            employeeId: "employee_1",
          } as never,
          audits: [{ id: "audit_1", runId: "run_1" }] as never,
        },
        {
          run: {
            id: "run_2",
            employeeId: "employee_1",
          } as never,
          audits: [{ id: "audit_2", runId: "run_2" }] as never,
        },
      ],
      dbClient,
    });

    expect(persisted).toBe(true);
    expect(dbClient.transaction).toHaveBeenCalledTimes(1);
    expect(valuesCalls).toEqual([
      {
        id: "run_1",
        employeeId: "employee_1",
      },
      [{ id: "audit_1", runId: "run_1" }],
      {
        id: "run_2",
        employeeId: "employee_1",
      },
      [{ id: "audit_2", runId: "run_2" }],
    ]);
  });

  it("runs post-persist work in the same transaction", async () => {
    const valuesCalls: unknown[] = [];
    const tx = {
      insert: mock(() => ({
        values: mock((payload: unknown) => {
          valuesCalls.push(payload);
          return Promise.resolve();
        }),
      })),
    };
    const dbClient = {
      transaction: mock(async (callback: (tx: typeof tx) => Promise<void>) => {
        await callback(tx);
      }),
    };
    const afterPersist = mock(async () => {
      valuesCalls.push("after-persist");
    });

    const persisted = await persistDigitalEmployeeFailureArtifacts({
      logContext: "scheduler failure for task_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
      afterPersist,
    });

    expect(persisted).toBe(true);
    expect(afterPersist).toHaveBeenCalledTimes(1);
    expect(valuesCalls).toEqual([
      {
        id: "run_1",
        employeeId: "employee_1",
      },
      [{ id: "audit_1", runId: "run_1" }],
      "after-persist",
    ]);
  });

  it("logs and swallows post-persist failures", async () => {
    const tx = {
      insert: mock(() => ({
        values: mock(() => Promise.resolve()),
      })),
    };
    const dbClient = {
      transaction: mock(async (callback: (tx: typeof tx) => Promise<void>) => {
        await callback(tx);
      }),
    };
    const logger = mock(() => {});

    const persisted = await persistDigitalEmployeeFailureArtifacts({
      logContext: "scheduler failure for task_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
      logger,
      afterPersist: async () => {
        throw new Error("task update failed");
      },
    });

    expect(persisted).toBe(false);
    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]?.[0]).toBe(
      "[digital-employees] failed to persist scheduler failure for task_1:"
    );
    expect(logger.mock.calls[0]?.[1]).toEqual({
      employeeId: "employee_1",
      runId: "run_1",
    });
    expect(logger.mock.calls[0]?.[2]).toBeInstanceOf(Error);
  });

  it("throws a typed runtime error after persisting failure artifacts", async () => {
    const tx = {
      insert: mock(() => ({
        values: mock(() => Promise.resolve()),
      })),
    };
    const dbClient = {
      transaction: mock(async (callback: (tx: typeof tx) => Promise<void>) => {
        await callback(tx);
      }),
    };

    const thrown = await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "runtime_execution_failed",
      message: "llm gateway unavailable",
      logContext: "chat execution failure for employee_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
    }).catch((error) => error);

    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "runtime_execution_failed",
      message: "llm gateway unavailable",
      details: {
        runId: "run_1",
      },
    });
  });

  it("still throws the typed error when failure persistence itself fails", async () => {
    const dbClient = {
      transaction: mock(async () => {
        throw new Error("insert failed");
      }),
    };
    const logger = mock(() => {});

    const thrown = await persistDigitalEmployeeFailureArtifactsOrThrow({
      code: "task_execution_failed",
      message: "mail adapter unavailable",
      logContext: "manual execution failure for task_1",
      artifacts: {
        run: {
          id: "run_1",
          employeeId: "employee_1",
        } as never,
        audits: [{ id: "audit_1", runId: "run_1" }] as never,
      },
      dbClient,
      logger,
    }).catch((error) => error);

    expect(logger).toHaveBeenCalledTimes(1);
    expect(thrown).toBeInstanceOf(DigitalEmployeeError);
    expect(thrown).toMatchObject({
      code: "task_execution_failed",
      message: "mail adapter unavailable",
      details: {
        runId: "run_1",
      },
    });
  });
});
