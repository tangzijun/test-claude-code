import { describe, expect, it } from "bun:test";
import {
  normalizeDigitalEmployeeToolBindingRow,
  normalizeIntegrationInstallationRow,
  resolveDigitalEmployeeToolEligibility,
} from "@/lib/digital-employees/tool-governance";

describe("digital employee tool governance", () => {
  it("normalizes integration installation rows", () => {
    expect(
      normalizeIntegrationInstallationRow({
        id: "install_1",
        orgId: "org_1",
        integrationKey: "external_messaging",
        status: "active",
        authMode: "oauth",
        config: '{"clientId":"ding_app_1"}',
        capabilityScope: '["message.send"]',
        healthState: "ok",
        lastError: null,
        installedBy: "user_1",
        installedAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      })
    ).toEqual({
      id: "install_1",
      orgId: "org_1",
      integrationKey: "external_messaging",
      status: "active",
      authMode: "oauth",
      config: { clientId: "ding_app_1" },
      capabilityScope: ["message.send"],
      healthState: "ok",
      lastError: null,
      installedBy: "user_1",
      installedAt: new Date("2026-03-21T00:00:00.000Z"),
      updatedAt: new Date("2026-03-21T00:00:00.000Z"),
    });
  });

  it("normalizes employee tool binding rows", () => {
    expect(
      normalizeDigitalEmployeeToolBindingRow({
        id: "binding_1",
        employeeId: "employee_1",
        orgId: "org_1",
        installationId: "install_1",
        toolKey: "external.message.send",
        status: "enabled",
        executionPolicy: "draft_only",
        triggerPolicy: "admin_only",
        createdBy: "user_1",
        createdAt: new Date("2026-03-21T00:00:00.000Z"),
        updatedAt: new Date("2026-03-21T00:00:00.000Z"),
      })
    ).toEqual({
      id: "binding_1",
      employeeId: "employee_1",
      orgId: "org_1",
      installationId: "install_1",
      toolKey: "external.message.send",
      status: "enabled",
      executionPolicy: "draft_only",
      triggerPolicy: "admin_only",
      createdBy: "user_1",
      createdAt: new Date("2026-03-21T00:00:00.000Z"),
      updatedAt: new Date("2026-03-21T00:00:00.000Z"),
    });
  });

  it("allows execution when installation is active and the tool binding is enabled", () => {
    expect(
      resolveDigitalEmployeeToolEligibility({
        installation: normalizeIntegrationInstallationRow({
          id: "install_1",
          orgId: "org_1",
          integrationKey: "external_messaging",
          status: "active",
          authMode: "oauth",
          config: {},
          capabilityScope: ["message.send"],
          healthState: "ok",
          lastError: null,
          installedBy: "user_1",
          installedAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
        binding: normalizeDigitalEmployeeToolBindingRow({
          id: "binding_1",
          employeeId: "employee_1",
          orgId: "org_1",
          installationId: "install_1",
          toolKey: "external.message.send",
          status: "enabled",
          executionPolicy: "allow_execute",
          triggerPolicy: "runtime_allowed",
          createdBy: "user_1",
          createdAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
      })
    ).toEqual({
      status: "allow_execute",
      installationId: "install_1",
    });
  });

  it("returns draft_only when binding policy is draft_only", () => {
    expect(
      resolveDigitalEmployeeToolEligibility({
        installation: normalizeIntegrationInstallationRow({
          id: "install_1",
          orgId: "org_1",
          integrationKey: "external_messaging",
          status: "active",
          authMode: "oauth",
          config: {},
          capabilityScope: ["message.send"],
          healthState: "ok",
          lastError: null,
          installedBy: "user_1",
          installedAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
        binding: normalizeDigitalEmployeeToolBindingRow({
          id: "binding_1",
          employeeId: "employee_1",
          orgId: "org_1",
          installationId: "install_1",
          toolKey: "external.message.send",
          status: "enabled",
          executionPolicy: "draft_only",
          triggerPolicy: "admin_only",
          createdBy: "user_1",
          createdAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
      })
    ).toEqual({
      status: "draft_only",
      installationId: "install_1",
    });
  });

  it("blocks execution when installation health is reauth_required", () => {
    expect(
      resolveDigitalEmployeeToolEligibility({
        installation: normalizeIntegrationInstallationRow({
          id: "install_1",
          orgId: "org_1",
          integrationKey: "external_messaging",
          status: "active",
          authMode: "oauth",
          config: {},
          capabilityScope: ["message.send"],
          healthState: "reauth_required",
          lastError: "token expired",
          installedBy: "user_1",
          installedAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
        binding: normalizeDigitalEmployeeToolBindingRow({
          id: "binding_1",
          employeeId: "employee_1",
          orgId: "org_1",
          installationId: "install_1",
          toolKey: "external.message.send",
          status: "enabled",
          executionPolicy: "allow_execute",
          triggerPolicy: "runtime_allowed",
          createdBy: "user_1",
          createdAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
      })
    ).toEqual({
      status: "forbidden",
      reason: "integration requires reauthorization",
    });
  });

  it("blocks execution when the employee is not bound to the tool", () => {
    expect(
      resolveDigitalEmployeeToolEligibility({
        installation: normalizeIntegrationInstallationRow({
          id: "install_1",
          orgId: "org_1",
          integrationKey: "external_messaging",
          status: "active",
          authMode: "oauth",
          config: {},
          capabilityScope: ["message.send"],
          healthState: "ok",
          lastError: null,
          installedBy: "user_1",
          installedAt: new Date("2026-03-21T00:00:00.000Z"),
          updatedAt: new Date("2026-03-21T00:00:00.000Z"),
        }),
        binding: null,
      })
    ).toEqual({
      status: "forbidden",
      reason: "tool is not enabled for this employee",
    });
  });
});
