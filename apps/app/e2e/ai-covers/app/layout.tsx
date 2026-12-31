import "./fixture.css";
import type { ReactNode } from "react";
import ReactQueryProvider from "@/queries/hooks/react-query-provider";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ReactQueryProvider>{children}</ReactQueryProvider>
      </body>
    </html>
  );
}
