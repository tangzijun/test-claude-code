import { db } from "@/lib/db";
import {
  digitalEmployeeRunAudits,
  digitalEmployeeRuns,
} from "@/lib/db/schema";
import {
  createDigitalEmployeeError,
  type DigitalEmployeeErrorCode,
} from "@/lib/digital-employees/errors";
import { logDigitalEmployeeRuntimeError } from "@/lib/digital-employees/runtime-observability";

type FailureArtifacts = {
  run: typeof digitalEmployeeRuns.$inferInsert;
  audits: Array<typeof digitalEmployeeRunAudits.$inferInsert>;
};

type FailurePersistenceTx = {
  insert: (table: unknown) => {
    values: (payload: unknown) => Promise<unknown>;
  };
  update?: (table: unknown) => {
    set: (payload: unknown) => {
      where: (clause: unknown) => Promise<unknown>;
    };
  };
};

type FailurePersistenceDbClient = {
  transaction: (
    callback: (tx: FailurePersistenceTx) => Promise<void>
  ) => Promise<unknown>;
};

export function createFailurePersistenceTx(tx: {
  insert: (table: never) => {
    values: (payload: never) => Promise<unknown>;
  };
  update?: (table: never) => {
    set: (payload: never) => {
      where: (clause: never) => Promise<unknown>;
    };
  };
}): FailurePersistenceTx {
  return {
    insert: (table: unknown) => ({
      values: (payload: unknown) =>
        tx.insert(table as never).values(payload as never),
    }),
    update: tx.update
      ? (table: unknown) => ({
          set: (payload: unknown) => ({
            where: (clause: unknown) =>
              tx.update?.(table as never).set(payload as never).where(clause as never) ??
              Promise.resolve(),
          }),
        })
      : undefined,
  };
}

export async function persistDigitalEmployeeFailureArtifacts(input: {
  logContext: string;
  artifacts: FailureArtifacts | FailureArtifacts[];
  dbClient?: FailurePersistenceDbClient;
  logger?: (...args: unknown[]) => void;
  afterPersist?: (tx: FailurePersistenceTx) => Promise<void>;
}) {
  const dbClient = input.dbClient ?? db;
  const logger = input.logger ?? console.error;
  const artifactsList = Array.isArray(input.artifacts)
    ? input.artifacts
    : [input.artifacts];

  try {
    await dbClient.transaction(async (tx) => {
      for (const artifacts of artifactsList) {
        await tx.insert(digitalEmployeeRuns).values(artifacts.run);
        await tx
          .insert(digitalEmployeeRunAudits)
          .values(artifacts.audits);
      }

      await input.afterPersist?.(tx as FailurePersistenceTx);
    });

    return true;
  } catch (error) {
    const firstArtifacts = artifactsList[0];
    logDigitalEmployeeRuntimeError({
      logger,
      logContext: `failed to persist ${input.logContext}`,
      employeeId: firstArtifacts?.run.employeeId ?? null,
      taskId:
        typeof firstArtifacts?.run.taskId === "string" ? firstArtifacts.run.taskId : null,
      runId: firstArtifacts?.run.id ?? null,
      triggerType:
        typeof firstArtifacts?.run.triggerType === "string"
          ? firstArtifacts.run.triggerType
          : null,
      errorCode:
        typeof firstArtifacts?.run.errorCode === "string"
          ? firstArtifacts.run.errorCode
          : null,
      errorMessage:
        typeof firstArtifacts?.run.errorMessage === "string"
          ? firstArtifacts.run.errorMessage
          : null,
      error,
    });
    return false;
  }
}

export async function persistDigitalEmployeeFailureArtifactsOrThrow(input: {
  code: Extract<
    DigitalEmployeeErrorCode,
    "runtime_execution_failed" | "task_execution_failed"
  >;
  message: string;
  logContext: string;
  artifacts: FailureArtifacts | FailureArtifacts[];
  dbClient?: FailurePersistenceDbClient;
  logger?: (...args: unknown[]) => void;
  afterPersist?: (tx: FailurePersistenceTx) => Promise<void>;
}): Promise<never> {
  await persistDigitalEmployeeFailureArtifacts({
    logContext: input.logContext,
    artifacts: input.artifacts,
    dbClient: input.dbClient,
    logger: input.logger,
    afterPersist: input.afterPersist,
  });

  const firstArtifacts = Array.isArray(input.artifacts)
    ? input.artifacts[0]
    : input.artifacts;

  throw createDigitalEmployeeError(input.code, input.message, {
    runId: firstArtifacts?.run.id ?? null,
  });
}
