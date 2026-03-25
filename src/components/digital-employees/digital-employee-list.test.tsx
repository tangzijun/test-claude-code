import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { DigitalEmployeeList } from "@/components/digital-employees/digital-employee-list";

describe("digital employee list", () => {
  it("renders a managed integration handoff hint when a tool selection is present", () => {
    const html = renderToStaticMarkup(
      <DigitalEmployeeList
        items={[
          {
            id: "employee_1",
            name: "运营助理",
            identity: "组织运营观察员",
            responsibilitySummary: "跟进组织运行状态",
            status: "active",
          },
        ]}
        selectionHint={{
          integrationKey: "external_messaging",
          toolKey: "external.message.send",
        }}
      />
    );

    expect(html).toContain("请打开目标数字员工详情页继续启用托管集成工具");
    expect(html).toContain("external.message.send");
    expect(html).toContain(
      "/console/digital-employees/employee_1?integrationKey=external_messaging&amp;toolKey=external.message.send#managed-integrations"
    );
  });

  it("omits the handoff hint when no managed integration selection is present", () => {
    const html = renderToStaticMarkup(
      <DigitalEmployeeList
        items={[
          {
            id: "employee_1",
            name: "运营助理",
            identity: "组织运营观察员",
            responsibilitySummary: "跟进组织运行状态",
            status: "active",
          },
        ]}
      />
    );

    expect(html).not.toContain("请打开目标数字员工详情页继续启用托管集成工具");
  });
});
