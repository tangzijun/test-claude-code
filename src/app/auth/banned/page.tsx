export default function BannedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="mx-auto max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-bold">账号已被禁用</h1>
        <p className="text-muted-foreground">
          您的账号已被管理员禁用，无法访问系统。如有疑问，请联系管理员。
        </p>
      </div>
    </div>
  );
}
