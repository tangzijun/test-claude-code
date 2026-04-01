# Voice Input Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为聊天输入区增加语音录音与语音附件能力，服务端通过阿里云 ISI 录音文件识别极速版生成转写文本，并让模型继续复用现有附件上下文注入链路。

**Architecture:** 前端在 `ChatInputCard` 内新增轻量录音状态机，录音结束后生成受支持格式的 `File` 并继续走现有 `/api/chat-attachments/upload` 链路。服务端在上传接口中先保存音频到 OSS，再通过独立的 `aliyun-flash-recognizer` 封装调用阿里云 ISI 获取转写文本，最后仍然写入 `chat_attachments.textUrl`，消息渲染端把附件拆分成 `image / audio / doc` 三类展示。

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Bun, Tailwind CSS v4, 阿里云 OSS, 阿里云 ISI FlashRecognizer, ESLint, bun:test, Playwright

---

### Task 1: 固化语音格式与转写服务边界

**Files:**
- Create: `src/lib/speech/aliyun-flash-recognizer.ts`
- Create: `src/lib/speech/aliyun-flash-recognizer.test.ts`
- Modify: `src/lib/chat/document-extractor.ts`
- Modify: `.env.development`
- Modify: `.env.production`
- Test: `bun test src/lib/speech/aliyun-flash-recognizer.test.ts`

- [ ] **Step 1: 先复核当前附件提取入口和环境变量模式**

Run: `sed -n '1,220p' src/lib/chat/document-extractor.ts && sed -n '1,120p' src/lib/sms/aliyun.ts`
Expected: 确认 `document-extractor` 目前按扩展名分流，阿里云已有 AccessKey 读取模式可复用。

- [ ] **Step 2: 写语音转写服务的失败测试**

Create `src/lib/speech/aliyun-flash-recognizer.test.ts` covering:
- 当 MIME 不是 `audio/*` 时拒绝调用
- 能从 `fileName + mediaType` 推导阿里云 `format`
- 当阿里云返回空文本时返回 `null`
- 当缺少必要环境变量时抛出明确错误

Use `bun:test` with mocked `fetch`:

```ts
it("maps audio/mpeg to mp3 format", async () => {
  const result = await transcribeAudioViaAliyun({
    fileName: "voice.mp3",
    mediaType: "audio/mpeg",
    ossUrl: "https://example.com/voice.mp3",
  });

  expect(fetch).toHaveBeenCalled();
  expect(result).toBe("hello world");
});
```

- [ ] **Step 3: 跑测试确认当前失败**

Run: `bun test src/lib/speech/aliyun-flash-recognizer.test.ts`
Expected: FAIL，因为服务文件尚未创建。

- [ ] **Step 4: 实现阿里云 FlashRecognizer 最小封装**

Create `src/lib/speech/aliyun-flash-recognizer.ts` with functions like:

```ts
export type AudioTranscriptionInput = {
  fileName: string;
  mediaType: string;
  ossUrl: string;
};

export async function transcribeAudioViaAliyun(
  input: AudioTranscriptionInput
): Promise<string | null> {}
```

Implementation requirements:
- 独立封装 `getAliyunNlsToken()`
- 独立封装 `resolveAliyunAudioFormat(fileName, mediaType)`
- 优先按 `mediaType` 推断格式，扩展名仅作兜底
- 构造 `FlashRecognizer` 请求 URL，优先使用 `audio_address`
- 解析阿里云响应中的识别文本
- 对空文本返回 `null`

- [ ] **Step 5: 让 `document-extractor` 接入音频分流**

Update `src/lib/chat/document-extractor.ts`:
- 在扩展名判断之前，优先判断 `mediaType.startsWith("audio/")`
- 对音频调用 `transcribeAudioViaAliyun`
- 保持图片 OCR 和文档解析逻辑不变

- [ ] **Step 6: 补齐所需环境变量说明**

Add new variables to `.env.development` and `.env.production` placeholders:
- `ALIYUN_NLS_APP_KEY`
- 如实现需要，也可增加 `ALIYUN_NLS_TOKEN_URL` 或 `ALIYUN_NLS_GATEWAY`

Do not overwrite existing secrets; only add missing keys in the same style as current env files.

- [ ] **Step 7: 运行语音服务单测确认通过**

Run: `bun test src/lib/speech/aliyun-flash-recognizer.test.ts`
Expected: PASS

- [ ] **Step 8: 提交语音服务边界层**

```bash
git add src/lib/speech/aliyun-flash-recognizer.ts src/lib/speech/aliyun-flash-recognizer.test.ts src/lib/chat/document-extractor.ts .env.development .env.production
git commit -m "feat: add aliyun speech transcription service"
```

### Task 2: 让上传接口接入语音 MIME 与转写链路

**Files:**
- Modify: `src/app/api/chat-attachments/upload/route.ts`
- Modify: `src/lib/chat/upload-file.ts`
- Create: `src/app/api/chat-attachments/upload/route.test.ts` or `src/lib/chat/upload-file.test.ts` if route-level unit test proves too heavy
- Test: `bun test src/app/api/chat-attachments/upload/route.test.ts`

- [ ] **Step 1: 先写上传接口的失败测试**

Cover:
- 支持新增音频 MIME type
- 语音文件会触发 `extractText()` 音频分支
- 转写失败时接口仍返回附件成功，`textUrl` 为空
- 不支持的音频格式仍返回 400

- [ ] **Step 2: 跑测试确认当前失败**

Run: `bun test src/app/api/chat-attachments/upload/route.test.ts`
Expected: FAIL，因为当前 `ALLOWED_TYPES` 不含音频 MIME，且没有对应断言。

- [ ] **Step 3: 扩展上传接口允许的音频类型**

Update `src/app/api/chat-attachments/upload/route.ts`:
- 增加第一版确认支持的 MIME types
- 不加入 `audio/webm`
- 保持文件大小、会话归属、OSS 上传、MD5 复用逻辑不变

- [ ] **Step 4: 优化上传返回值以兼容前端语音预览**

If needed, extend JSON response with fields that help UI:
- `mediaType`
- `ossUrl`
- 保持现有字段兼容

Only add fields that are already available on the server side; avoid schema changes here.

- [ ] **Step 5: 运行接口单测**

Run: `bun test src/app/api/chat-attachments/upload/route.test.ts`
Expected: PASS

- [ ] **Step 6: 运行局部 lint**

Run: `bun run lint -- src/app/api/chat-attachments/upload/route.ts src/lib/chat/upload-file.ts src/lib/chat/document-extractor.ts src/lib/speech/aliyun-flash-recognizer.ts`
Expected: exit code 0

- [ ] **Step 7: 提交上传链路改动**

```bash
git add src/app/api/chat-attachments/upload/route.ts src/lib/chat/upload-file.ts src/lib/chat/document-extractor.ts src/lib/speech/aliyun-flash-recognizer.ts src/app/api/chat-attachments/upload/route.test.ts
git commit -m "feat: support audio attachments in upload pipeline"
```

### Task 3: 增加输入区录音状态机并接入附件上传

**Files:**
- Modify: `src/components/chat/chat-input-card.tsx`
- Modify: `src/components/chat/chat-interface.tsx`
- Modify: `src/components/chat/file-preview-strip.tsx`
- Test: `bun run lint -- src/components/chat/chat-input-card.tsx src/components/chat/chat-interface.tsx src/components/chat/file-preview-strip.tsx`

- [ ] **Step 1: 先复核当前输入区和附件状态流**

Run: `sed -n '1,260p' src/components/chat/chat-input-card.tsx && sed -n '160,300p' src/components/chat/chat-interface.tsx && sed -n '1,220p' src/components/chat/file-preview-strip.tsx`
Expected: 确认 `ChatInputCard` 只负责收集文件，上传状态集中在 `ChatInterface`。

- [ ] **Step 2: 在输入框组件中加入录音状态机**

Update `src/components/chat/chat-input-card.tsx`:
- 增加 `idle | recording | processing`
- 增加麦克风按钮
- 请求 `navigator.mediaDevices.getUserMedia({ audio: true })`
- 用 `MediaRecorder` 收集音频片段
- 结束录音后组装 `File` 并调用 `onFilesAdd`
- 取消录音时清理 `MediaRecorder`、`MediaStream` 和本地缓存

- [ ] **Step 3: 为第一版格式约束添加能力判断**

In `src/components/chat/chat-input-card.tsx`:
- 用 `MediaRecorder.isTypeSupported()` 选择首选录音 MIME
- 若浏览器只支持 `webm`，则禁用录音入口或提示“当前浏览器暂不支持语音录音”
- 不在第一版里新增浏览器端转码

- [ ] **Step 4: 让附件预览条支持语音卡片**

Update `src/components/chat/file-preview-strip.tsx`:
- 把非图片附件拆成 `audio/*` 与其他文档
- 语音卡片展示麦克风或音频图标、文件名、上传状态
- 若能从 `<audio>` 元数据拿到时长，则显示时长；拿不到时先不阻塞上传

- [ ] **Step 5: 让上传中的语音附件能被发送前识别为 ready**

Update `src/components/chat/chat-interface.tsx` only as needed:
- 复用现有 `onFilesAdd -> uploadFile -> readyFiles` 流程
- 不改变文本消息发送协议
- 确认“语音附件无文本也能单独发送”这一路径不被破坏

- [ ] **Step 6: 运行局部 lint**

Run: `bun run lint -- src/components/chat/chat-input-card.tsx src/components/chat/chat-interface.tsx src/components/chat/file-preview-strip.tsx`
Expected: exit code 0

- [ ] **Step 7: 提交输入区录音能力**

```bash
git add src/components/chat/chat-input-card.tsx src/components/chat/chat-interface.tsx src/components/chat/file-preview-strip.tsx
git commit -m "feat: add voice recording to chat input"
```

### Task 4: 增加消息中的语音气泡展示

**Files:**
- Modify: `src/components/chat/message-bubble.tsx`
- Modify: `src/app/chat/[conversationId]/page.tsx`
- Modify: `src/app/share/[token]/page.tsx`
- Test: `bun run lint -- src/components/chat/message-bubble.tsx src/app/chat/[conversationId]/page.tsx src/app/share/[token]/page.tsx`

- [ ] **Step 1: 先确认消息附件加载字段足够支撑音频播放**

Run: `sed -n '1,220p' src/app/chat/[conversationId]/page.tsx && sed -n '1,220p' src/app/share/[token]/page.tsx`
Expected: 确认服务端已把 `fileName`、`mediaType`、`ossUrl` 带给 `MessageBubble`。

- [ ] **Step 2: 重构 `MessageBubble` 的附件分类**

Update `src/components/chat/message-bubble.tsx`:
- 从当前 `image / doc` 两类改成 `image / audio / doc`
- 现有图片和文档行为保持不变

- [ ] **Step 3: 新增用户消息语音气泡 UI**

Render for `audio/*` attachments:
- 播放/暂停控制
- 文件名或“语音消息”
- 简单时长显示
- 使用原始 `ossUrl` 作为 `<audio>` 源

Keep it lightweight:
- 不做波形图
- 不做拖拽 seek UI
- 不做多音频全局播放队列，先允许浏览器原生音频行为

- [ ] **Step 4: 确认分享页和历史消息页都能正确显示**

Because both pages consume message attachments:
- 验证历史消息渲染
- 验证分享页面渲染

- [ ] **Step 5: 运行局部 lint**

Run: `bun run lint -- src/components/chat/message-bubble.tsx src/app/chat/[conversationId]/page.tsx src/app/share/[token]/page.tsx`
Expected: exit code 0

- [ ] **Step 6: 提交语音消息渲染**

```bash
git add src/components/chat/message-bubble.tsx src/app/chat/[conversationId]/page.tsx src/app/share/[token]/page.tsx
git commit -m "feat: render audio attachments as voice bubbles"
```

### Task 5: 端到端验证与回归检查

**Files:**
- Verify: `src/components/chat/chat-input-card.tsx`
- Verify: `src/components/chat/chat-interface.tsx`
- Verify: `src/components/chat/file-preview-strip.tsx`
- Verify: `src/components/chat/message-bubble.tsx`
- Verify: `src/app/api/chat-attachments/upload/route.ts`
- Verify: `src/lib/chat/document-extractor.ts`
- Verify: `src/lib/speech/aliyun-flash-recognizer.ts`
- Test: `bun test src/lib/chat/attachment-context.test.ts src/lib/chat/message-sanitizer.test.ts src/lib/speech/aliyun-flash-recognizer.test.ts`
- Test: `bun run lint -- src/components/chat/chat-input-card.tsx src/components/chat/chat-interface.tsx src/components/chat/file-preview-strip.tsx src/components/chat/message-bubble.tsx src/app/api/chat-attachments/upload/route.ts src/lib/chat/document-extractor.ts src/lib/speech/aliyun-flash-recognizer.ts`
- Test: `bun run build`
- Test: `bunx playwright test e2e/chat.spec.ts` or the nearest existing chat flow file if `e2e/chat.spec.ts` does not exist

- [ ] **Step 1: 跑聊天相关单测**

Run: `bun test src/lib/chat/attachment-context.test.ts src/lib/chat/message-sanitizer.test.ts src/lib/speech/aliyun-flash-recognizer.test.ts`
Expected: PASS

- [ ] **Step 2: 跑语音功能相关 lint**

Run: `bun run lint -- src/components/chat/chat-input-card.tsx src/components/chat/chat-interface.tsx src/components/chat/file-preview-strip.tsx src/components/chat/message-bubble.tsx src/app/api/chat-attachments/upload/route.ts src/lib/chat/document-extractor.ts src/lib/speech/aliyun-flash-recognizer.ts`
Expected: exit code 0

- [ ] **Step 3: 跑完整构建**

Run: `bun run build`
Expected: exit code 0

- [ ] **Step 4: 跑聊天主流程 E2E**

Run: `bunx playwright test e2e/chat.spec.ts`
Expected: 若存在对应文件则 PASS；若项目实际使用其他聊天测试文件，替换为真实文件路径并记录。

- [ ] **Step 5: 人工检查关键场景**

Check:
- 支持的浏览器可正常开始录音、结束录音、取消录音
- 语音附件在上传成功后进入可发送状态
- 仅发送语音附件时，消息能正常创建
- 消息列表里语音可播放
- 转写成功时模型能消费 `textUrl`
- 转写失败时语音附件仍可保留但不会注入模型
- 图片和文档附件行为无回归

- [ ] **Step 6: 汇总最终结果与剩余风险**

Report:
- 实际支持的浏览器与录音 MIME
- 新增环境变量
- 是否最终采用 `audio_address` 还是二进制直传到阿里云
- 若 E2E 未覆盖真实麦克风录音，明确说明该部分仍依赖人工验证

