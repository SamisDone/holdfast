import { NextResponse, type NextRequest } from "next/server";
import { isAllowedOrigin } from "@/lib/same-origin";

export function proxy(request: NextRequest) {
  if (!isAllowedOrigin(request)) {
    return new NextResponse("Cross-origin request refused.", { status: 403 });
  }
}
