import figma from "@figma/code-connect"
import { Rectangle } from "./rectangle"

figma.connect(
  Rectangle,
  "https://www.figma.com/design/xTE8daCoQ6dw4p1MhGa1zk/Untitled?node-id=4-2",
  {
    example: () => <Rectangle />,
  }
)
