import { cn } from "@/lib/utils"

function Rectangle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex h-[57px] w-[182px] items-center justify-center bg-[#d9d9d9] text-xs text-black",
        className
      )}
      {...props}
    >
      啊实打实大
    </div>
  )
}

export { Rectangle }
